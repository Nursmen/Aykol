import mysql.connector
from mysql.connector import Error
import sys

# Fix encoding for Windows console
if sys.platform == 'win32':
    sys.stdout.reconfigure(encoding='utf-8')

# MySQL connection settings
db_config = {
    'host': 'localhost',
    'user': 'root',
    'password': '',
    'port': 3306
}

print("="*80)
print("MySQL Connection Test")
print("="*80)

try:
    # Connect without specifying database
    connection = mysql.connector.connect(**db_config)

    if connection.is_connected():
        print("✓ Successfully connected to MySQL server")

        # Get server info
        db_info = connection.get_server_info()
        print(f"✓ MySQL Server version: {db_info}")

        # List all databases
        cursor = connection.cursor()
        cursor.execute("SHOW DATABASES;")
        databases = cursor.fetchall()

        print(f"\nAvailable databases:")
        print("-" * 40)
        db_list = [db[0] for db in databases]
        for db in db_list:
            print(f"  - {db}")

        # Check if law_rag_db exists
        if 'law_rag_db' in db_list:
            print(f"\n✓ Database 'law_rag_db' EXISTS")

            # Connect to the database and check tables
            connection.database = 'law_rag_db'
            cursor.execute("SHOW TABLES;")
            tables = cursor.fetchall()

            if tables:
                print(f"\nTables in 'law_rag_db':")
                print("-" * 40)
                for table in tables:
                    print(f"  - {table[0]}")

                # Check vectorized_laws table
                if ('vectorized_laws',) in tables or 'vectorized_laws' in [t[0] for t in tables]:
                    cursor.execute("SELECT COUNT(*) FROM vectorized_laws;")
                    count = cursor.fetchone()[0]
                    print(f"\n✓ Table 'vectorized_laws' has {count} records")
            else:
                print(f"\n✗ Database 'law_rag_db' exists but has no tables")
        else:
            print(f"\n✗ Database 'law_rag_db' DOES NOT EXIST")
            print("\nYou need to import the SQL file:")
            print("  1. Open XAMPP Control Panel")
            print("  2. Click 'Admin' next to MySQL (opens phpMyAdmin)")
            print("  3. Create database 'law_rag_db'")
            print("  4. Import the law_rag_db.sql file")

        cursor.close()
        connection.close()
        print("\n✓ Connection closed")

except Error as e:
    print(f"\n✗ Error: {e}")
    print("\nTroubleshooting:")
    print("  1. Make sure MySQL is running in XAMPP Control Panel")
    print("  2. Check if port 3306 is correct")
    print("  3. Verify username is 'root' with empty password")

print("="*80)
