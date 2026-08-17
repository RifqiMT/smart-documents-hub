from app.services.quiz import (
    apply_answer,
    compute_mastery,
    grade_answer,
    parse_quiz_completion,
    public_question,
    reset_attempts,
)


SAMPLE = """
{
  "topics": ["Parties", "Dates"],
  "questions": [
    {
      "kind": "multiple_choice",
      "prompt": "Who is the buyer in this agreement?",
      "choices": ["Acme Ltd", "Contoso plc", "Northwind", "Fabrikam"],
      "answer": "Contoso plc",
      "explanation": "The opening names Contoso plc as the buyer.",
      "topic": "Parties"
    },
    {
      "kind": "multiple_choice",
      "prompt": "What is the agreement date?",
      "choices": ["1 Jan 2025", "12 Mar 2026", "30 Aug 2026", "4 Jul 2024"],
      "answer": "B",
      "explanation": "The header states 12 Mar 2026.",
      "topic": "Dates"
    },
    {
      "kind": "short_answer",
      "prompt": "Name the seller in this agreement.",
      "answer": "Acme Ltd",
      "explanation": "Acme Ltd is named as the seller.",
      "topic": "Parties"
    },
    {
      "kind": "short_answer",
      "prompt": "What net payment period does the file require?",
      "answer": "Net 30",
      "explanation": "Clause 4 requires Net 30.",
      "topic": "Payment"
    }
  ]
}
"""


def test_parse_resolves_letter_answers_and_assigns_ids():
    topics, questions = parse_quiz_completion(SAMPLE, count=8)
    assert "Parties" in topics
    assert len(questions) == 4
    assert questions[1]["answer"] == "12 Mar 2026"
    assert all(item["id"] for item in questions)
    assert questions[0]["kind"] == "multiple_choice"


def test_public_question_hides_answer_until_attempted():
    _, questions = parse_quiz_completion(SAMPLE, count=4)
    hidden = public_question(questions[0])
    assert hidden["revealed"] is False
    assert hidden["answer"] is None
    assert hidden["explanation"] is None
    updated, graded = apply_answer(questions, questions[0]["id"], "Contoso plc")
    shown = public_question(graded)
    assert shown["revealed"] is True
    assert shown["answer"] == "Contoso plc"
    assert shown["last_correct"] is True
    assert updated[0]["attempts"][0]["correct"] is True


def test_grade_multiple_choice_accepts_letter_and_text():
    question = {
        "kind": "multiple_choice",
        "choices": ["Acme Ltd", "Contoso plc", "Northwind", "Fabrikam"],
        "answer": "Contoso plc",
    }
    assert grade_answer(question, "Contoso plc")
    assert grade_answer(question, "b")
    assert grade_answer(question, "2")
    assert not grade_answer(question, "Acme Ltd")


def test_grade_short_answer_is_lenient():
    question = {"kind": "short_answer", "answer": "Net 30", "choices": []}
    assert grade_answer(question, "net 30")
    assert grade_answer(question, "the net 30 period")
    assert not grade_answer(question, "net 60")


def test_mastery_and_reset():
    _, questions = parse_quiz_completion(SAMPLE, count=4)
    questions, _ = apply_answer(questions, questions[0]["id"], "Contoso plc")
    questions, _ = apply_answer(questions, questions[1]["id"], "1 Jan 2025")
    mastery = compute_mastery(questions, ["Parties", "Dates", "Payment"])
    assert mastery["answered"] == 2
    assert mastery["correct_last"] == 1
    assert mastery["complete"] is False
    parties = next(item for item in mastery["by_topic"] if item["topic"] == "Parties")
    assert parties["mastered"] is True
    dates = next(item for item in mastery["by_topic"] if item["topic"] == "Dates")
    assert dates["mastered"] is False
    assert "Dates" in mastery["weak_topics"]
    cleared = reset_attempts(questions)
    assert all(item["attempts"] == [] for item in cleared)
