"""Tests for the initial skill-matching algorithm."""

from app.algorithms.skill_matching import extract_skills, match_skills

PYTHON_JOB = ['Python', 'Django', 'PostgreSQL', 'REST API']
PYTHON_CANDIDATE = ['Python', 'Django', 'PostgreSQL', 'React']


def test_full_match_scores_100():
    result = match_skills(['Python', 'Git'], ['Python', 'Git', 'Docker'])
    assert result.score == 100.0
    assert result.matched == ['Python', 'Git']
    assert result.missing == []


def test_partial_match_scores_75():
    """The project example: 3 of 4 required skills → 75%."""
    result = match_skills(PYTHON_JOB, PYTHON_CANDIDATE)
    assert result.score == 75.0
    assert sorted(result.matched) == ['Django', 'PostgreSQL', 'Python']
    assert result.missing == ['REST API']


def test_normalized_and_fuzzy_variants_match():
    result = match_skills(['REST API', 'Node.js'], ['rest-api', 'nodejs'])
    assert result.score == 100.0


def test_no_candidate_skills_scores_zero():
    result = match_skills(PYTHON_JOB, [])
    assert result.score == 0.0
    assert result.missing == PYTHON_JOB


def test_no_required_skills_scores_zero_neutral():
    result = match_skills([], ['Python'])
    assert result.score == 0.0
    assert result.matched == []


def test_extract_skills_from_resume_text():
    text = 'Experienced developer using Python, Django and REST APIs with PostgreSQL.'
    found = extract_skills(text, ['Python', 'Django', 'PostgreSQL', 'REST API', 'Kubernetes'])
    skills = [skill for skill, _ in found]
    assert 'Python' in skills
    assert 'Django' in skills
    assert 'PostgreSQL' in skills
    assert 'Kubernetes' not in skills


def test_extract_skills_slug_boundary_avoids_false_positive():
    # "node" must not match inside "nodejs"
    found = extract_skills('We use nodejs here', ['node'])
    assert found == []
