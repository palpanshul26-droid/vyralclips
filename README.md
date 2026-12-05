# VyralClipper — 100% Zero-Cost AI Video Clipping & Reframing Studio

An OpusClip-style full-stack application built strictly on free-tier services and open-source AI tools.

## Architecture (Zero-Cost Stack)

- **Frontend (`frontend/`)**: React + Vite + Tailwind CSS in **Soothing Light Glassmorphism** (deployable free on Vercel or Android WebView).
- **Backend (`backend/`)**: Lightweight Python FastAPI worker (<1GB RAM) for Render Free Tier or Hugging Face Spaces CPU, running:
  - **Gemini API Free Tier** (`gemini-3.1-flash-lite` + fallback chain) for Viral Moment Analysis
  - **OpenCV + MediaPipe BlazeFace** + EMA smoothing + FFmpeg `sendcmd` for 9:16 AI Face Reframing
  - **Faster-Whisper (`tiny` CPU `int8`)** + 14-style `.ass` subtitle burner
  - **DeepFilterNet / FFmpeg RNNoise / `afftdn` + `-14 LUFS` `loudnorm`** for AI Audio Enhancement
- **Auth & Database (`firebase/`)**: Firebase Spark (Free) Plan with **Google Sign-In ONLY** and strict Firestore security rules.
- **0% Fee Payments**: Dynamic client-side UPI QR (`qrcode`), Google Pay & Paytm Android intent launchers, and 12-digit UTR verification stored in Firestore `payments`.

## Quick Start (Local Development)

### 1. Backend (FastAPI + FFmpeg)
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```

### 3. Deploy Firebase Firestore Rules
```bash
cd firebase
firebase deploy --only firestore
```
Also enable **Google Sign-In** in Firebase Console -> Authentication -> Sign-in method (leave Email/Password, Phone, and Anonymous disabled) and add your Vercel domain to **Authorized domains**.

## Approving Pending UPI Payments
When a user submits a 12-digit UTR in the payment popup, a document is created in `payments/{id}` with `status: "pending"`. To approve:
1. Verify the UTR in your bank/UPI app (`6386084198@fam`).
2. In Firebase Console -> Firestore:
   - Set `payments/{id}.status` = `"approved"`
   - Update `users/{uid}`:
     - For Pro (₹299): `plan: "pro_299"`, `dailyClipLimit: 20`
     - For Studio (₹1200): `plan: "studio_1200"`, `dailyClipLimit: 100`
     - Set `planExpiryDate` to 30 days ahead.
