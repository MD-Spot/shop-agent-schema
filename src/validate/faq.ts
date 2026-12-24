import { asArray, getString, hasType, isObject } from "../nodes.js";
import type { CheckResult, JsonLdObject } from "../types.js";
import { fail, pass, warn } from "./helpers.js";

export function validateFaqPage(page: JsonLdObject): CheckResult[] {
  const raw = page["mainEntity"];
  if (raw === undefined) {
    return [
      fail(
        "faq.mainEntity",
        "FAQPage is missing mainEntity.",
        10,
        "Add mainEntity as an array of Question objects with name and acceptedAnswer.",
        "mainEntity",
      ),
    ];
  }

  const questions = asArray(raw).filter(isObject);
  if (questions.length === 0) {
    return [
      fail(
        "faq.mainEntity",
        "FAQPage mainEntity is empty or not a Question list.",
        10,
        "Provide at least one Question in FAQPage.mainEntity.",
        "mainEntity",
      ),
    ];
  }

  const checks: CheckResult[] = [
    pass(
      "faq.mainEntity",
      `FAQPage mainEntity lists ${questions.length} question(s).`,
      6,
      "mainEntity",
    ),
  ];

  questions.forEach((question, index) => {
    const path = `mainEntity[${index}]`;
    if (!hasType(question, "Question") && question["@type"] !== undefined) {
      checks.push(
        warn(
          "faq.question.type",
          `${path} @type is not Question.`,
          2,
          'Set each mainEntity item @type to "Question".',
          `${path}.@type`,
        ),
      );
    }

    const name = getString(question["name"]);
    if (name) {
      checks.push(pass("faq.question.name", `${path} has a question name.`, 4, `${path}.name`));
    } else {
      checks.push(
        fail(
          "faq.question.name",
          `${path} is missing Question.name.`,
          4,
          "Set Question.name to the visible question text.",
          `${path}.name`,
        ),
      );
    }

    const answer = question["acceptedAnswer"];
    if (!isObject(answer)) {
      checks.push(
        fail(
          "faq.question.acceptedAnswer",
          `${path} is missing acceptedAnswer.`,
          5,
          'Add acceptedAnswer: { "@type": "Answer", "text": "..." }.',
          `${path}.acceptedAnswer`,
        ),
      );
      return;
    }

    if (!hasType(answer, "Answer") && answer["@type"] !== undefined) {
      checks.push(
        warn(
          "faq.answer.type",
          `${path}.acceptedAnswer @type is not Answer.`,
          1,
          'Set acceptedAnswer.@type to "Answer".',
          `${path}.acceptedAnswer.@type`,
        ),
      );
    }

    const text = getString(answer["text"]) ?? getString(answer["name"]);
    if (text) {
      checks.push(
        pass(
          "faq.question.answerText",
          `${path} has acceptedAnswer text.`,
          5,
          `${path}.acceptedAnswer.text`,
        ),
      );
    } else {
      checks.push(
        fail(
          "faq.question.answerText",
          `${path} acceptedAnswer is missing text.`,
          5,
          "Set acceptedAnswer.text to the visible answer.",
          `${path}.acceptedAnswer.text`,
        ),
      );
    }
  });

  return checks;
}
