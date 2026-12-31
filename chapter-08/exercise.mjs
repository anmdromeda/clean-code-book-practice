// Chapter 8 — Boundaries: keep third-party code behind an adapter
// Idea: Third-party code should live at the edge of the system behind an adapter that translates
// between the vendor's quirky API and our domain model. Do not leak vendor payloads or vendor
// exceptions into the domain, and make the boundary explicit so tests can replace the vendor
// with a deterministic fake client.
// What to do:
// [x] 1. Introduce an adapter around the SMS vendor so the application depends on a small,
//        clean interface instead of constructing or exposing `RelaySmsApi` details.
// [x] 2. Inject the vendor client through the constructor so tests can replace it with a fake,
//        and translate requests and responses at the boundary.
// [x] 3. Wrap vendor failures and rejections in a domain-facing `ReminderDeliveryError` that
//        includes the recipient and preserves the original failure as `cause`.
// [x] 4. Preserve base behavior:
//        - Default clinic name is "Clinic".
//        - Message text: `Hi ${patientName}, reminder: appointment on ${appointmentDate} at ${appointmentTime}.`
//        - Send to the vendor as `{ msisdn, text, from, flash: false }`, where `msisdn` is digits
//          only and `from` is the clinic name.
//        - Accepted phone numbers may include spaces, hyphens, parentheses, and an optional
//          leading `+`; require 8 to 15 digits and normalize the returned recipient to `+<digits>`.
//        - Vendor success response: `{ accepted: true, ref, stage }`.
//        - Vendor failure response: `{ accepted: false, failure: { code, detail } }`.
// [x] 5. Export the API expected by the tests: `AppointmentReminderSender` and
//        `ReminderDeliveryError`.
//
// API contract:
// - Export class `AppointmentReminderSender`.
//   - `new AppointmentReminderSender({ smsClient, clinicName = "Clinic" })`.
//   - `async sendReminder({ patientName, phoneNumber, appointmentDate, appointmentTime })`
//     calls `await smsClient.dispatch({ msisdn, text, from: clinicName, flash: false })` once.
//   - On vendor success returns:
//     `{ messageId: ref, recipient: "+<digits>", status: stage.toLowerCase() }`.
//   - On vendor failure throws `ReminderDeliveryError` with message
//     `Could not send reminder to +<digits>: <detail>`, a `recipient` property, and `cause`
//     exposing the vendor failure's `code` and `detail`.
//   - If `smsClient.dispatch` rejects, wrap the rejection in `ReminderDeliveryError` with
//     message `Could not send reminder to +<digits>: <original message>`, a `recipient`
//     property, and the original error as `cause`.
// - Invalid phone number throws RangeError("phoneNumber must contain 8 to 15 digits")
//   before calling the vendor.
// - Export class `ReminderDeliveryError extends Error`.

class RelaySmsApi {
  async dispatch({ msisdn, text, from, flash }) {
    if (typeof msisdn !== "string" || !/^\d+$/.test(msisdn)) {
      return {
        accepted: false,
        failure: {
          code: "INVALID_MSISDN",
          detail: "MSISDN must contain digits only",
        },
      };
    }

    return {
      accepted: true,
      ref: `relay-${msisdn.slice(-4)}`,
      stage: "QUEUED",
    };
  }
}

function normalizePhoneNumberForLegacy(phoneNumber) {
  return phoneNumber.replace(/[\s()-]/g, "").replace(/^\+/, "");
}

function buildReminderTextForLegacy({ patientName, appointmentDate, appointmentTime }) {
  return `Hi ${patientName}, reminder: appointment on ${appointmentDate} at ${appointmentTime}.`;
}

export async function sendReminderLegacy({
  patientName,
  phoneNumber,
  appointmentDate,
  appointmentTime,
  clinicName = "Clinic",
}) {
  const relaySmsApi = new RelaySmsApi();
  const msisdn = normalizePhoneNumberForLegacy(phoneNumber);
  const text = buildReminderTextForLegacy({
    patientName,
    appointmentDate,
    appointmentTime,
  });

  const response = await relaySmsApi.dispatch({
    msisdn,
    text,
    from: clinicName,
    flash: false,
  });

  if (!response.accepted) {
    return {
      failed: response.failure.code,
      detail: response.failure.detail,
    };
  }

  return response;
}

export class AppointmentReminderSender {
  static #DEFAULT_CLINIC_NAME = "Clinic";

  #smsClient;
  #clinicName;

  constructor({ smsClient, clinicName = AppointmentReminderSender.#DEFAULT_CLINIC_NAME }) {
    this.#smsClient = smsClient;
    this.#clinicName = clinicName;
  }

  async sendReminder({ patientName, phoneNumber, appointmentDate, appointmentTime }) {
    const payload = {
      msisdn: new PhoneNumber(phoneNumber).toNormalized(),
      text: AppointmentReminderMsgBuilder.buildText({ patientName, appointmentDate, appointmentTime }),
      from: this.#clinicName,
      flash: false,
    };

    return await this.#handleSend(payload);
  }

  async #handleSend({ msisdn, text, from, flash }) {
    const recipient = `+${msisdn}`;

    try {
      const response = await this.#smsClient.dispatch({ msisdn, text, from, flash });

      if (!response.accepted) {
        throw new ReminderDeliveryError({
          recipient,
          detail: response.failure.detail,
          cause: {
            code: response.failure.code,
            detail: response.failure.detail,
          },
        });
      }

      return { messageId: response.ref, recipient, status: response.stage.toLowerCase() };
    } catch (error) {
      if (error instanceof ReminderDeliveryError) {
        throw error;
      }

      throw new ReminderDeliveryError({
        recipient,
        detail: error.message,
        cause: error,
      });
    }
  }
}

class PhoneNumber {
  #raw;
  static #MIN_LENGTH = 8;
  static #MAX_LENGTH = 15;

  constructor(raw) {
    this.#ensureIsValid(raw);
    this.#raw = raw;
  }

  #ensureIsValid(value) {
    if (typeof value !== "string") {
      throw new RangeError("PhoneNumber raw value must be a string");
    }

    const onlyDigits = this.#removeNonDigits(value);

    const hasLetters = onlyDigits.match(/\D/g) !== null;

    if (hasLetters) {
      throw new RangeError("phoneNumber must contain 8 to 15 digits");
    }

    const digitsLen = onlyDigits.length;

    if (digitsLen < PhoneNumber.#MIN_LENGTH || digitsLen > PhoneNumber.#MAX_LENGTH) {
      throw new RangeError("phoneNumber must contain 8 to 15 digits");
    }
  }

  #removeNonDigits(value) {
    return value.replace(/[\s()-]/g, "").replace(/^\+/, "");
  }

  toNormalized() {
    return this.#removeNonDigits(this.#raw);
  }
}

class AppointmentReminderMsgBuilder {
  static buildText({ patientName, appointmentDate, appointmentTime }) {
    return `Hi ${patientName}, reminder: appointment on ${appointmentDate} at ${appointmentTime}.`;
  }
}

export class ReminderDeliveryError extends Error {
  constructor({ detail, recipient, cause }) {
    const message = `Could not send reminder to ${recipient}: ${detail}`;
    super(message);
    this.name = "ReminderDeliveryError";
    this.recipient = recipient;
    this.cause = cause;
  }
}
