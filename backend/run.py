#!/usr/bin/env python
"""
Thinkshell LMS - Backend Server Runner
Run this script to start the Flask development server
"""

import os
import sys
from app import create_app

def main():
    """Main entry point for running the application."""
    try:
        # Create app instance
        app = create_app(os.getenv('FLASK_ENV', 'development'))
        
        # Get port from environment or use default
        port = int(os.getenv('PORT', 5000))
        
        print("=" * 50)
        print("Thinkshell LMS Backend Server")
        print("=" * 50)
        print(f"Server: http://localhost:{port}")
        print(f"Mode: {os.getenv('FLASK_ENV', 'development')}")
        print("Database: SQLite")
        print("=" * 50)
        print("\nPress CTRL+C to stop the server\n")
        
        # Run the app
        app.run(host='0.0.0.0', port=port, debug=True)
        
    except KeyboardInterrupt:
        print("\nServer stopped by user")
        sys.exit(0)
    except Exception as e:
        print(f"\nError starting server: {e}")
        sys.exit(1)

if __name__ == '__main__':
    main()
