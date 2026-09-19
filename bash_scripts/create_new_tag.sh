#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if ! command -v whiptail &> /dev/null; then
    echo "Error: whiptail is required. Install it using: sudo apt install whiptail"
    exit 1
fi

while [ "$PWD" != "/" ] && [ ! -f "package.json" ]; do
    cd .. # Push to Project Directory (until package.json is found)
done

if [ ! -f "package.json" ]; then
    echo "gg missing package.json"
    exit 1
fi

if ! CHOICE=$(whiptail --title "Git Release & Tag Manager" \
    --menu "Select an action:" 15 60 3 \
    "1" "Create and push a new version tag (X.X.X)" \
    "2" "Delete existing tags (local & remote)" \
    "3" "Simulate Release for Linux." \
    "4" "Exit" 3>&1 1>&2 2>&3); then
    exit 0
fi

if [ "$CHOICE" = "4" ]; then
    exit 0
fi

case "$CHOICE" in
    1)
        # jq '.bundle.targets = ["deb", "rpm"]' src-tauri/tauri.conf.json > tmp.json && mv tmp.json src-tauri/tauri.conf.json

        if ! INPUT_VERSION=$(whiptail --title "Create Tag" --inputbox "Enter version number (format X.X.X, e.g., 1.0.0):" 10 50 3>&1 1>&2 2>&3); then
            exit 0
        fi

        if [[ ! "$INPUT_VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
            whiptail --title "Error" --msgbox "Invalid format! Please use X.X.X (e.g., 1.0.0)." 8 50
            exit 1
        fi

        jq ".version = \"$INPUT_VERSION\"" src-tauri/tauri.conf.json > tmp.json && mv tmp.json src-tauri/tauri.conf.json
        sed -i "s/^version\s*=\s*\".*\"/version = \"$INPUT_VERSION\"/" src-tauri/Cargo.toml
        TAG_NAME="v$INPUT_VERSION"

        if whiptail --title "Confirm Push" --yesno "Create and push tag '$TAG_NAME' to remote?" 10 50; then
            git tag -a "$TAG_NAME" -m "Release $TAG_NAME"
            git push origin "$TAG_NAME"
            whiptail --title "Success" --msgbox "Successfully created and pushed tag: $TAG_NAME" 8 50
        fi

        echo "> Building for AppImage..."
        # jq '.bundle.targets = "all"' src-tauri/tauri.conf.json > tmp.json && mv tmp.json src-tauri/tauri.conf.json

        source "$SCRIPT_DIR/build_signed.sh"
        ;;
    2)
        git fetch --tags >/dev/null 2>&1
        mapfile -t TAGS < <(git tag -l)

        if [ ${#TAGS[@]} -eq 0 ]; then
            whiptail --title "Notice" --msgbox "No local or remote tags found." 10 40
            exit 0
        fi

        TAG_MENU_ARGS=()
        for i in "${!TAGS[@]}"; do
            TAG_MENU_ARGS+=("$((i+1))" "${TAGS[$i]}")
        done

        if SELECTED_TAG_NUM=$(whiptail --title "Delete Tag" \
            --menu "Select a tag to delete:" 20 50 10 \
            "${TAG_MENU_ARGS[@]}" 3>&1 1>&2 2>&3); then

            TARGET_TAG="${TAGS[$((SELECTED_TAG_NUM-1))]}"

            if whiptail --title "Confirm Deletion" --yesno "Delete '$TARGET_TAG' locally and from remote?" 10 60; then
                git tag -d "$TARGET_TAG" 2>/dev/null || true
                git push origin --delete "$TARGET_TAG" 2>/dev/null || true
                whiptail --title "Success" --msgbox "Successfully deleted tag: $TARGET_TAG" 8 50
            fi
        fi
        ;;
    3)
      echo "bablbam"
      act -j build-linux --secret-file .secrets
      ;;
esac

exit 0