"""Vercel Python entry: expose the FastAPI app from app/server.py as an ASGI function."""
import os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'app'))

from server import app  # noqa: E402,F401
