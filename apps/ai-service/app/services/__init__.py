"""Service-layer orchestration between routes and algorithms.

Routes should stay thin: parse schemas, call a service function, return
the response model. Services hold reusable cross-algorithm workflows
(e.g. "score a whole application pipeline").
"""
