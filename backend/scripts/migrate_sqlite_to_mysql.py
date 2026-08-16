import os
import sys
from urllib.parse import quote_plus

from dotenv import load_dotenv
from sqlalchemy import MetaData, create_engine, insert, text
from sqlalchemy.engine import make_url

CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.abspath(os.path.join(CURRENT_DIR, ".."))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)


def build_mysql_uri() -> str:
    env_uri = os.getenv("SQLALCHEMY_DATABASE_URI")
    if env_uri:
        return env_uri

    host = os.getenv("DB_HOST", "127.0.0.1")
    port = os.getenv("DB_PORT", "3306")
    user = os.getenv("DB_USER", "root")
    password = quote_plus(os.getenv("DB_PASSWORD", ""))
    db_name = os.getenv("DB_NAME", "thinkshell_lms")
    return f"mysql+pymysql://{user}:{password}@{host}:{port}/{db_name}"


def ensure_database_exists(mysql_uri: str) -> None:
    url = make_url(mysql_uri)
    db_name = url.database
    if not db_name:
        raise ValueError("MySQL URI must include a database name.")

    server_url = url.set(database=None)
    server_engine = create_engine(server_url, future=True)
    with server_engine.begin() as conn:
        conn.execute(
            text(
                f"CREATE DATABASE IF NOT EXISTS `{db_name}` "
                "CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
            )
        )
    server_engine.dispose()


def create_mysql_tables() -> None:
    from app import create_app

    app = create_app(os.getenv("FLASK_ENV", "default"))
    with app.app_context():
        # create_app already calls db.create_all(); this ensures model metadata is loaded.
        pass


def migrate(sqlite_path: str, mysql_uri: str) -> None:
    src_engine = create_engine(f"sqlite:///{sqlite_path}", future=True)
    dest_engine = create_engine(mysql_uri, future=True)

    src_meta = MetaData()
    src_meta.reflect(bind=src_engine)

    dest_meta = MetaData()
    dest_meta.reflect(bind=dest_engine)

    src_tables = [t for t in src_meta.sorted_tables if t.name in dest_meta.tables]
    if not src_tables:
        raise RuntimeError("No matching tables found between SQLite source and MySQL target.")

    with dest_engine.begin() as dest_conn:
        dest_conn.execute(text("SET FOREIGN_KEY_CHECKS=0"))
        for table in reversed(dest_meta.sorted_tables):
            if table.name in {t.name for t in src_tables}:
                dest_conn.execute(table.delete())
        dest_conn.execute(text("SET FOREIGN_KEY_CHECKS=1"))

    total_rows = 0
    with src_engine.connect() as src_conn, dest_engine.begin() as dest_conn:
        for src_table in src_tables:
            rows = src_conn.execute(src_table.select()).mappings().all()
            if not rows:
                print(f"[SKIP] {src_table.name}: 0 rows")
                continue

            dest_table = dest_meta.tables[src_table.name]
            payload = [dict(r) for r in rows]
            dest_conn.execute(insert(dest_table), payload)
            total_rows += len(payload)
            print(f"[OK] {src_table.name}: {len(payload)} rows migrated")

    src_engine.dispose()
    dest_engine.dispose()
    print(f"[DONE] Migration complete. Total rows migrated: {total_rows}")


if __name__ == "__main__":
    load_dotenv()
    load_dotenv(os.path.join(os.path.dirname(__file__), "..", ".env"))

    backend_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    sqlite_file = os.path.join(backend_dir, "lms.db")
    if not os.path.exists(sqlite_file):
        raise FileNotFoundError(f"SQLite DB not found: {sqlite_file}")

    mysql_uri = build_mysql_uri()
    ensure_database_exists(mysql_uri)
    create_mysql_tables()
    migrate(sqlite_file, mysql_uri)
