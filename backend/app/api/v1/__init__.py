"""Version 1 API package.

The operational API uses the 18-table ``ai_emergency_research`` schema.  The
former encounter prototype lives in ``endpoints/`` for source-history only and
is deliberately not registered: it targets deprecated tables such as
``emergency_visits`` and must never be reachable in the running application.
"""

from app.api.routes import router

__all__ = ["router"]
