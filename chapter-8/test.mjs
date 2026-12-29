// Tests for the exercise (Chapter 8)
// Idea: Prove that the SMS vendor is isolated behind an adapter with an injected client, that
// requests and responses are translated to our domain model, and that vendor failures are wrapped
// without leaking vendor payloads or errors to callers.
// What to do:
// 1. Import `AppointmentReminderSender` and `ReminderDeliveryError` and cover these cases:
//    request/response translation, phone normalization and default clinic name, invalid phone
//    numbers, vendor failure responses, and rejected vendor promises.
// 2. Use fake SMS clients to verify the vendor boundary is explicit and deterministic.

import assert from "node:assert/strict";
import test from "node:test";
import { AppointmentReminderSender, ReminderDeliveryError } from "./exercise.mjs";

function createFakeSmsClient(response) {
  const calls = [];

  return {
    calls,
    async dispatch(request) {
      calls.push(structuredClone(request));
      return structuredClone(response);
    },
  };
}

test("translates a reminder request and maps the vendor response to domain data", async () => {
  const smsClient = createFakeSmsClient({
    accepted: true,
    ref: "R-9001",
    stage: "QUEUED",
  });
  const sender = new AppointmentReminderSender({
    smsClient,
    clinicName: "Bright Smile Clinic",
  });

  const result = await sender.sendReminder({
    patientName: "Ana Ruiz",
    phoneNumber: "+34 600-111-222",
    appointmentDate: "2026-01-15",
    appointmentTime: "09:30",
  });

  assert.deepEqual(result, {
    messageId: "R-9001",
    recipient: "+34600111222",
    status: "queued",
  });
  assert.equal(smsClient.calls.length, 1);
  assert.deepEqual(smsClient.calls[0], {
    msisdn: "34600111222",
    text: "Hi Ana Ruiz, reminder: appointment on 2026-01-15 at 09:30.",
    from: "Bright Smile Clinic",
    flash: false,
  });
});

test("normalizes phone formats and defaults the clinic name to Clinic", async () => {
  const smsClient = createFakeSmsClient({
    accepted: true,
    ref: "R-9002",
    stage: "DELIVERED",
  });
  const sender = new AppointmentReminderSender({ smsClient });

  const result = await sender.sendReminder({
    patientName: "Luis Gomez",
    phoneNumber: "(34) 600-222-333",
    appointmentDate: "2026-02-03",
    appointmentTime: "14:05",
  });

  assert.deepEqual(result, {
    messageId: "R-9002",
    recipient: "+34600222333",
    status: "delivered",
  });
  assert.deepEqual(smsClient.calls[0], {
    msisdn: "34600222333",
    text: "Hi Luis Gomez, reminder: appointment on 2026-02-03 at 14:05.",
    from: "Clinic",
    flash: false,
  });
});

test("rejects invalid phone numbers before calling the vendor", async () => {
  const smsClient = createFakeSmsClient({
    accepted: true,
    ref: "R-9003",
    stage: "QUEUED",
  });
  const sender = new AppointmentReminderSender({ smsClient });

  for (const phoneNumber of ["12345", "1234567890123456", "+34 600 111 222 ext 9"]) {
    await assert.rejects(
      () =>
        sender.sendReminder({
          patientName: "Ana Ruiz",
          phoneNumber,
          appointmentDate: "2026-01-15",
          appointmentTime: "09:30",
        }),
      {
        name: "RangeError",
        message: "phoneNumber must contain 8 to 15 digits",
      },
    );
  }

  assert.equal(smsClient.calls.length, 0);
});

test("wraps vendor failure responses in ReminderDeliveryError", async () => {
  const smsClient = createFakeSmsClient({
    accepted: false,
    failure: {
      code: "MSISDN_BLOCKED",
      detail: "Recipient opted out",
    },
  });
  const sender = new AppointmentReminderSender({ smsClient });

  await assert.rejects(
    () =>
      sender.sendReminder({
        patientName: "Ana Ruiz",
        phoneNumber: "+34 600-111-222",
        appointmentDate: "2026-01-15",
        appointmentTime: "09:30",
      }),
    (error) => {
      assert.ok(error instanceof Error);
      assert.ok(error instanceof ReminderDeliveryError);
      assert.equal(error.name, "ReminderDeliveryError");
      assert.equal(error.recipient, "+34600111222");
      assert.equal(error.message, "Could not send reminder to +34600111222: Recipient opted out");
      assert.equal(error.cause?.code, "MSISDN_BLOCKED");
      assert.equal(error.cause?.detail, "Recipient opted out");
      return true;
    },
  );
});

test("wraps rejected vendor promises in ReminderDeliveryError", async () => {
  const vendorError = new Error("relay timeout");
  const smsClient = {
    async dispatch() {
      throw vendorError;
    },
  };
  const sender = new AppointmentReminderSender({ smsClient });

  await assert.rejects(
    () =>
      sender.sendReminder({
        patientName: "Ana Ruiz",
        phoneNumber: "+34 600-111-222",
        appointmentDate: "2026-01-15",
        appointmentTime: "09:30",
      }),
    (error) => {
      assert.ok(error instanceof Error);
      assert.ok(error instanceof ReminderDeliveryError);
      assert.equal(error.name, "ReminderDeliveryError");
      assert.equal(error.recipient, "+34600111222");
      assert.equal(error.message, "Could not send reminder to +34600111222: relay timeout");
      assert.equal(error.cause, vendorError);
      return true;
    },
  );
});
