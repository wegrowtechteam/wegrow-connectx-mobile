# WeGrow ConnectX Mobile (React Native / Expo)

A cross-platform mobile application mirroring the exact design language, branding, Microsoft Teams calling format, and features of **WeGrow ConnectX**.

---

## 📱 Features

- **Exact ConnectX Branding & Aesthetics**:
  - `WeGrow ConnectX` header with brand orange accent (`#FF6A13`).
  - Ecosystem Brand Switching:
    - **WeGrow** (`#2F7D4F` emerald green)
    - **SkillCampus** (`#3A47C4` indigo blue)
    - **BSchool** (`#8E2C3C` crimson)
  - Full **Dark Mode** and **Light Mode** support with smooth color tokens.
- **Microsoft Teams Direct Calling with Ringtone**:
  - Direct 1-tap **Audio Call** and **Video Call** buttons on any user or conversation header.
  - Realistic Teams ringtone and outgoing dialtone feedback (`expo-av`).
  - Live pulse ripple animation during outgoing calls.
  - Interactive Call Modals: Outgoing, Incoming (Accept/Decline), and Active connected call with duration timer.
- **Direct & Group Chats**:
  - Real-time messaging via Socket.io.
  - Quick emoji reactions (`👍`, `❤️`, `😂`, `🎉`, `🔥`, `👏`) with reaction counters.
  - Categorized **Emoji Picker Modal** (Smileys, gestures, reactions).
  - `@Mention` autocomplete popup: mentions send email notifications through Resend and MongoDB Activity logs.
- **Teams & Channels**:
  - Ecosystem brand selector.
  - Channels list (`#general`, `#announcements`, `#development`, etc.).
  - Rich discussion posts with author initials, timestamps, and thread replies.
- **Activity & Notifications**:
  - Unread badge counter.
  - Mention alerts with Resend email delivery indicators.
  - Call notifications.
- **Presence & Profiles**:
  - Status indicators: `Available` (green), `Busy` / `DND` (red), `Away` / `BRB` (yellow), `Offline` (gray).
  - Custom status message updates.
  - One-Tap **Demo Account Sign-In** (`Rajkumar A`, `Ashokkumar M`, `Priyadharshini K`).
  - Configurable Backend Server Endpoint (defaults to live Render backend `https://wegrow-connectx-backend.onrender.com/api`, with support for local dev).

---

## 🚀 How to Run

Navigate to the mobile directory:
```bash
cd d:\wegrow-connectx\wegrow-connectx-mobile
```

### 1. Start the Expo Dev Server:
```bash
npx expo start
```

### 2. Run on Android (Emulator or Connected Device):
```bash
npm run android
```
*(Tip: On Android emulator, the default API endpoint `http://10.0.2.2:5000/api` connects directly to your backend running on port 5000)*

### 3. Run on iOS (Simulator or Physical iPhone via Expo Go):
```bash
npm run ios
```

### 4. Run on Web Preview:
```bash
npx expo start --web
```

---

## 🛠 Project Structure

```
wegrow-connectx-mobile/
├── App.js                      # Root application entry with Providers & Safe Area
├── app.json                    # Expo configuration & app branding
├── package.json
└── src/
    ├── theme/
    │   └── colors.js           # Shared color palette, ecosystem brands & dark/light themes
    ├── services/
    │   ├── api.js              # REST API client with AsyncStorage token storage
    │   ├── socket.js           # Socket.io client with calling & chat listeners
    │   └── callAudio.js        # MS Teams audio ringtone & dialtone playback
    ├── context/
    │   ├── AuthContext.js      # Session, login, demo accounts & presence
    │   └── AppContext.js       # Global state for brands, channels, chats, calling, and theme
    ├── components/
    │   ├── common/
    │   │   ├── Avatar.js       # Initials avatar with presence dot
    │   │   ├── Header.js       # ConnectX brand bar, brand pill & theme switcher
    │   │   ├── EmojiPickerModal.js # Categorized emoji selector
    │   │   └── MentionList.js  # Floating @mention autocomplete
    │   ├── call/
    │   │   ├── OutgoingCallModal.js # Teams calling screen with pulse rings
    │   │   ├── IncomingCallModal.js # Teams incoming call with accept/decline
    │   │   └── ActiveCallModal.js   # Connected call with duration timer
    │   └── navigation/
    │       └── BottomTabs.js   # Bottom navigation rail (Activity, Chat, Teams, Calls, Profile)
    └── screens/
        ├── GateScreen.js       # Sign in & one-tap demo account login
        ├── MainApp.js          # Main view coordinator
        ├── ChatListScreen.js   # Search, recent chats & quick contacts
        ├── ConversationScreen.js # Messages, calling buttons, reactions & mentions
        ├── TeamsScreen.js      # Brand switcher, channels & post stream
        ├── CallsScreen.js      # Direct dial directory
        ├── ActivityScreen.js   # Mention notifications & alerts
        └── ProfileScreen.js    # User card, status selector & settings
```
