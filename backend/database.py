# SQLite connection setup
# This handles the actual connection to SQLite.
# It initializes the database engine and provides the "session"
# that allows your main.py routes to securely read and write data to the database file.
# Separating this from main.py keeps your code modular and easier to debug.