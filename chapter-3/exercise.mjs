// Chapter 3 — Functions: small, single-purpose and one level of abstraction
// Idea: A function should do one thing, have a name that reveals intention, take few arguments
// (no flags), and avoid side effects or hidden global state.
// What to do:
// [ ] 1. Split the giant function into small functions that each do one thing and stay at a single level of abstraction.
// [ ] 2. Rename the function, its parameters and variables to express intention; remove the boolean flags.
// [ ] 3. Remove hidden global state and side effects: do not mutate the input array or participant objects.
// [ ] 4. Preserve base behavior: trim names, validate input with `RangeError`, sort eligible participants,
//        assign competition ranks (ties share a rank), list disqualified participants last, and format
//        the result as text.
// [ ] 5. Export the API expected by the tests: `formatLeaderboard`.
//
// API contract:
// - `formatLeaderboard(participants)` returns a string with one line per participant.
// - Eligible line: `<rank>. <name> | <score> pts | <penaltySeconds>s penalty`
// - Disqualified line: `DQ. <name> | disqualified`
// - Empty list returns `"No participants"`.
// - Invalid input throws `RangeError` with an explicit message.

class ParticipantsValidator {
  static EMPTY_LIST_MESSAGE = "No participants";

  static ensureIsValid(participant) {
    if (typeof participant !== "object" || participant === null) {
      throw new RangeError("Invalid participant");
    }

    this.ensureHasValidName(participant.name);
    this.ensureHasValidScore(participant.score);
  }

  static ensureHasValidName(value) {
    if (typeof value !== "string" || value.trim().length === 0) {
      throw new RangeError("Invalid participant: name is required");
    }
  }

  static ensureHasValidScore(value) {
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
      throw new RangeError("Invalid participant: score must be a non-negative number");
    }
  }

  static isValidPenaltySeconds(value) {
    return typeof value === "number" && Number.isFinite(value) && value >= 0;
  }

  static ensureIsValidList(list) {
    if (!Array.isArray(list)) {
      throw new RangeError("participants must be an array");
    }
  }

  static isEmptyList(list) {
    return list.length === 0;
  }
}

class LeaderboardParticipant {
  constructor({ name, penaltySeconds, disqualified, score }) {
    ParticipantsValidator.ensureIsValid({ name, penaltySeconds, score });

    this.name = name?.trim();
    this.penaltySeconds = ParticipantsValidator.isValidPenaltySeconds(penaltySeconds) ? penaltySeconds : 0;
    this.disqualified = disqualified || false;
    this.rank = null;
    this.score = score;
  }

  getName() {
    return this.name;
  }

  isDisqualified() {
    return this.disqualified;
  }

  getPenaltySeconds() {
    return this.penaltySeconds;
  }

  getScore() {
    return this.score;
  }

  getRank() {
    return this.rank;
  }

  setRank(value) {
    this.rank = value;
  }

  isTied(otherParticipant) {
    if (!otherParticipant) {
      return false;
    }

    const hasSameScore = otherParticipant.getScore() === this.getScore();
    const hasSamePenaltySeconds = otherParticipant.getPenaltySeconds() === this.getPenaltySeconds();

    return hasSameScore && hasSamePenaltySeconds;
  }
}

class ParticipantSortCriteria {
  compare(participantA, participantB) {
    throw new Error("Method not implemented");
  }

  shouldApply(participantA, participantB) {
    throw new Error("Method not implemented");
  }
}

class ByNameAscSortCriteria extends ParticipantSortCriteria {
  shouldApply(participantA, participantB) {
    return true;
  }

  compare(participantA, participantB) {
    if (participantA.name < participantB.name) {
      return -1;
    }

    if (participantA.name > participantB.name) {
      return 1;
    }

    return 0;
  }
}

class ByLessPenaltySecondsSortCriteria extends ParticipantSortCriteria {
  shouldApply(participantA, participantB) {
    return participantA.penaltySeconds !== participantB.penaltySeconds;
  }

  compare(participantA, participantB) {
    return participantA.penaltySeconds - participantB.penaltySeconds;
  }
}

class ByHighScoreSortCriteria extends ParticipantSortCriteria {
  shouldApply(participantA, participantB) {
    return participantA.score !== participantB.score;
  }

  compare(participantA, participantB) {
    return participantB.score - participantA.score;
  }
}

class LeaderboardDrawer {
  constructor() {
    this.lines = [];
  }

  appendLine(line) {
    this.lines.push(line);
  }

  addParticipantLine(participant) {
    if (participant.isDisqualified()) {
      this.appendLine(this.createDisqualifiedParticipantLine(participant));
      return;
    }

    this.appendLine(this.createEligibleParticipantLine(participant));
  }

  createEligibleParticipantLine(participant) {
    return `${participant.getRank()}. ${participant.getName()} | ${participant.getScore()} pts | ${participant.getPenaltySeconds()}s penalty`;
  }

  createDisqualifiedParticipantLine(participant) {
    return `DQ. ${participant.getName()} | disqualified`;
  }

  drawLines() {
    return this.lines.join("\n");
  }
}

class ParticipantsRanker {
  static rank(participants) {
    let lastRank = 0;
    let prevParticipant = null;
    const rankedList = [];

    for (let i = 0; i < participants.length; i++) {
      const participant = participants[i];
      const rank = prevParticipant && participant.isTied(prevParticipant) ? lastRank : i + 1;

      lastRank = rank;
      prevParticipant = participant;

      participant.setRank(rank);
      rankedList.push(participant);
    }

    return rankedList;
  }
}

function sortParticipantsList(list, criterias = []) {
  return [...list].sort(function (participantA, participantB) {
    for (const criteria of criterias) {
      if (criteria.shouldApply(participantA, participantB)) {
        return criteria.compare(participantA, participantB);
      }
    }
  });
}

function prepareAndSortParticipants(list) {
  const eligibleParticipants = [];
  const disqualifiedParticipants = [];

  for (const participantInfo of list) {
    const participant = new LeaderboardParticipant(participantInfo);

    if (participant.isDisqualified()) {
      disqualifiedParticipants.push(participant);
    } else {
      eligibleParticipants.push(participant);
    }
  }

  return {
    eligibleParticipants: sortParticipantsList(eligibleParticipants, [
      new ByHighScoreSortCriteria(),
      new ByLessPenaltySecondsSortCriteria(),
      new ByNameAscSortCriteria(),
    ]),

    disqualifiedParticipants: sortParticipantsList(disqualifiedParticipants, [new ByNameAscSortCriteria()]),
  };
}

export function formatLeaderboard(list) {
  ParticipantsValidator.ensureIsValidList(list);

  if (ParticipantsValidator.isEmptyList(list)) {
    return ParticipantsValidator.EMPTY_LIST_MESSAGE;
  }

  const { eligibleParticipants, disqualifiedParticipants } = prepareAndSortParticipants(list);

  const rankedParticipants = ParticipantsRanker.rank(eligibleParticipants);
  const leaderboardParticipants = [...rankedParticipants, ...disqualifiedParticipants];

  const leaderboardDrawer = new LeaderboardDrawer();

  for (const participant of leaderboardParticipants) {
    leaderboardDrawer.addParticipantLine(participant);
  }

  return leaderboardDrawer.drawLines();
}
