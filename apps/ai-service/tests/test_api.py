"""API-level tests: health endpoint and internal-key enforcement."""

from fastapi.testclient import TestClient

from app.core.config import settings
from app.main import app

client = TestClient(app)

MATCH_PAYLOAD = {
    'job': {
        'title': 'Python Developer',
        'required_skills': ['Python', 'Django', 'PostgreSQL', 'REST API'],
        'min_experience_years': 3,
    },
    'candidate': {
        'skills': ['Python', 'Django', 'PostgreSQL', 'React'],
        'experience_years': 4,
    },
}


def auth_headers() -> dict[str, str]:
    return {'X-Internal-API-Key': settings.internal_api_key}


def test_health():
    response = client.get('/health')
    assert response.status_code == 200
    assert response.json()['status'] == 'ok'


def test_match_endpoint_requires_internal_key():
    response = client.post('/ai/match/jobs', json=MATCH_PAYLOAD)
    assert response.status_code == 401


def test_match_endpoint_with_key_returns_explainable_score():
    response = client.post('/ai/match/jobs', json=MATCH_PAYLOAD, headers=auth_headers())
    assert response.status_code == 200
    body = response.json()
    # skills 75% (3 of 4) × .6 + experience 100% × .25 + education 100% × .15 = 85
    assert body['score'] == 85.0
    assert body['skill_match']['missing_skills'] == ['REST API']
    assert set(body['breakdown']) == {'skills', 'experience', 'education'}
    assert body['explanation']


def test_rank_endpoint_orders_candidates():
    payload = {
        'job': MATCH_PAYLOAD['job'],
        'candidates': [
            {'skills': ['Figma'], 'experience_years': 0},
            {'skills': ['Python', 'Django', 'PostgreSQL', 'REST API'], 'experience_years': 5},
        ],
    }
    response = client.post('/ai/rank/candidates', json=payload, headers=auth_headers())
    assert response.status_code == 200
    ranked = response.json()['ranked']
    assert [item['rank'] for item in ranked] == [1, 2]
    assert ranked[0]['score'] > ranked[1]['score']


def test_recommend_endpoint_caps_top_n():
    payload = {
        'candidate': {'skills': ['Python'], 'experience_years': 2},
        'jobs': [
            {'id': f'j{i}', 'title': f'Job {i}', 'required_skills': ['Python']} for i in range(5)
        ],
        'top_n': 3,
    }
    response = client.post('/ai/recommend/jobs', json=payload, headers=auth_headers())
    assert response.status_code == 200
    assert len(response.json()['recommendations']) == 3
