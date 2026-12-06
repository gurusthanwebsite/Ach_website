import psycopg2

conn = psycopg2.connect("postgresql://gurusthan_owner:bXdFRJyE5e0rZy6SuaWSIBtPBpPlA8Ld@localhost:5432/gurusthan_connect_dev")
cur = conn.cursor()
cur.execute("SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY table_name")
tables = [r[0] for r in cur.fetchall()]
print("Current PostgreSQL Tables:")
for t in tables:
    print(" -", t)

cur.execute("SELECT typname FROM pg_type WHERE typnamespace = (SELECT oid FROM pg_namespace WHERE nspname = 'public') AND typtype = 'e'")
enums = [r[0] for r in cur.fetchall()]
print("\nCurrent Enums:")
for e in enums:
    print(" -", e)

conn.close()
