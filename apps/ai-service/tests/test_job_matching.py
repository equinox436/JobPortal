"""Tests for weighted job matching, ranking and recommendations."""

from app.algorithms.candidate_ranking import rank_candidates
from app.algorithms.job_matching import match_job_to_candidate
from app.algorithms.job_recommendation import recommend_jobs
from app.schemas.common import CandidateProfile, JobProfile

PYTHON_JOB = JobProfile(
    id='job-1',
    title='Python Developer',
    required_skills=['Python', 'Django', 'PostgreSQL', 'REST API'],
    min_experience_years=3,
    required_education='bachelor',
    location='Kathmandu',
)

STRONG_CANDIDATE = CandidateProfile(
    id='c1',
    skills=['Python', 'Django', 'PostgreSQL', 'REST API'],
    experience_years=4,
    education='bachelor',
    preferred_locations=['Kathmandu'],
)

PARTIAL_CANDIDATE = CandidateProfile(
    id='c2',
    skills=['Python', 'React'],
    experience_years=1,
    education='diploma',
)

NO_MATCH_CANDIDATE = CandidateProfile(
    id='c3',
    skills=['Figma', 'UI/UX Design'],
    experience_years=0,
    education='secondary',
)


def test_strong_candidate_scores_high():
    result = match_job_to_candidate(PYTHON_JOB, STRONG_CANDIDATE)
    assert result.score >= 95
    assert result.breakdown['skills'] == 100.0
    assert result.breakdown['experience'] == 100.0
    assert result.breakdown['education'] == 100.0
    assert 'matched 4/4' in result.explanation


def test_partial_candidate_scores_lower_and_explains_missing_skills():
    result = match_job_to_candidate(PYTHON_JOB, PARTIAL_CANDIDATE)
    assert 0 < result.score < 95
    assert 'Django' in result.skill_match.missing
    assert 'Python' in result.skill_match.matched


def test_no_required_skills_redistributes_weight():
    job = JobProfile(id='job-2', title='Generalist', required_skills=[])
    result = match_job_to_candidate(job, STRONG_CANDIDATE)
    # skills criterion excluded → experience + education only (both 100 here)
    assert result.score == 100.0


def test_ranking_orders_best_first_with_ranks():
    ranked = rank_candidates(PYTHON_JOB, [NO_MATCH_CANDIDATE, PARTIAL_CANDIDATE, STRONG_CANDIDATE])
    assert [item.candidate.id for item in ranked] == ['c1', 'c2', 'c3']
    assert [item.rank for item in ranked] == [1, 2, 3]
    assert ranked[0].result.score > ranked[1].result.score > ranked[2].result.score


def test_recommendations_sorted_and_capped():
    jobs = [
        JobProfile(id='j1', title='Python Developer', required_skills=['Python', 'Django']),
        JobProfile(id='j2', title='Designer', required_skills=['Figma']),
        JobProfile(id='j3', title='Frontend', required_skills=['React', 'TypeScript']),
    ]
    recs = recommend_jobs(STRONG_CANDIDATE, jobs, top_n=2)
    assert len(recs) == 2
    assert recs[0].job.id == 'j1'
    assert recs[0].score >= recs[1].score


def test_location_preference_adds_bonus():
    # min experience keeps the base score below 100 so the +5 bonus is visible
    job_kathmandu = JobProfile(id='k', title='Dev', required_skills=['Python'], min_experience_years=2, location='Kathmandu')
    job_elsewhere = JobProfile(id='e', title='Dev', required_skills=['Python'], min_experience_years=2, location='Pokhara')
    candidate = CandidateProfile(skills=['Python'], experience_years=1, preferred_locations=['Kathmandu'])
    recs = recommend_jobs(candidate, [job_elsewhere, job_kathmandu])
    assert recs[0].job.id == 'k'
    assert recs[0].score == recs[1].score + 5
