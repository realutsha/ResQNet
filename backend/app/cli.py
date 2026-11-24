"""ResQNet Administrative CLI Tool."""
import argparse
import getpass
import sys

from app.config import get_settings


def create_admin() -> None:
    """Interactively create the initial system administrator."""
    settings = get_settings()
    print(f"ResQNet Admin CLI ({settings.APP_ENV})")
    email = input("Admin Email: ").strip()
    if not email or "@" not in email:
        print("Error: Valid email address is required.", file=sys.stderr)
        sys.exit(1)

    password = getpass.getpass("Admin Password: ")
    password_confirm = getpass.getpass("Confirm Password: ")
    if password != password_confirm:
        print("Error: Passwords do not match.", file=sys.stderr)
        sys.exit(1)

    if len(password) < 8:
        print("Error: Password must be at least 8 characters.", file=sys.stderr)
        sys.exit(1)

    print(f"Admin account for {email} prepared for persistence in Phase 2 data model.")


def main() -> None:
    """Main CLI entrypoint."""
    parser = argparse.ArgumentParser(description="ResQNet Management CLI")
    subparsers = parser.add_subparsers(dest="command", help="Command to run")

    subparsers.add_parser("create-admin", help="Interactively create initial admin user")

    args = parser.parse_args()
    if args.command == "create-admin":
        create_admin()
    else:
        parser.print_help()


if __name__ == "__main__":
    main()
