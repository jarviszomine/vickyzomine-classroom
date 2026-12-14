<p align="center">
  <img src="public/vz-logo-horizontal.png" alt="Vickyzomine AI Classroom" width="460">
</p>

<p align="center"><b>A personal AI tutor for your child, running on your own computer.</b><br>
Type a topic, and an AI teacher, games, hands-on activities, picture slides, a whiteboard and a quiz are made for <i>your</i> child: their age, class, syllabus, the subjects they need help with, and the things they love.</p>

---

## What it does

- **Connect the AI you already have.** On first launch, pick one:
  - **ChatGPT subscription** (Plus / Pro): official *Sign in with ChatGPT*. Nothing to install.
  - **Claude subscription** (Pro / Max): uses Claude Code on your computer, signed in with your own Claude account.
  - **API key**: OpenAI, Google Gemini (free tier), OpenRouter, DeepSeek, Groq, a local Ollama, or any OpenAI-compatible endpoint.
- **Onboard each child.** Name, age, class, board (Samacheer, CBSE, ICSE…), language (English, Tanglish or Tamil), subjects, where they're strong, where they need help, and their interests.
- **Natural teacher voices, free:** Kokoro (open-source) runs on your computer. Pick 1 of 2 female and 1 of 2 male voices (Indian accent available) during onboarding; tap ▶ to listen.
- **Games first:** classes open with a game or activity and mix hands-on widgets with short picture slides, ending with a quiz game.
- **Pick an AI tutor persona:** Friendly Akka/Anna 🤗, Strict Teacher 📏, Fun Storyteller 📖 or Science Explorer 🔬.
- **Every class is personalized.** The child's profile and the tutor's teaching style go into every request: the outline, the slides, narration, quizzes and classroom chat.
- **Suggested lessons** on the home page come from each child's weak and strong subjects and their interests.
- **Several children** on one install, each with their own profile and tutor.
- **Private by design.** Profiles and settings stay on your computer. API keys are stored encrypted. Only the lesson requests go to the AI you chose.

## Install

**You need:** a Mac, Windows or Linux computer with 8 GB of RAM (16 GB is smoother) and about 8 GB of free disk, and **[Docker Desktop](https://www.docker.com/products/docker-desktop/)** (free).
For the *Claude subscription* option you also need **[Node.js](https://nodejs.org)** (the LTS version).

1. **Download** this project: the green **Code** button above → **Download ZIP**, then unzip it (double-click the zip).
2. **Open Docker Desktop** once and wait until it says it's running.
3. **Start the classroom:**

| Computer | Start | Stop |
| --- | --- | --- |
| Mac | open **Terminal** and paste `bash ~/Downloads/vickyzomine-classroom-main/start.sh` (or double-click **start.command**; the first time macOS asks you to allow it in *System Settings → Privacy & Security → Open Anyway*) | `bash ~/Downloads/vickyzomine-classroom-main/stop.sh` or double-click **stop.command** |
| Windows | right-click the zip → **Extract All**, then double-click **start.bat** in the extracted folder (if Windows warns you: *More info* → *Run anyway*) | double-click **stop.bat** |
| Linux | `bash start.sh` in a terminal | `bash stop.sh` |

The first start downloads the app and its natural-voice engine (about 2.5 GB, 5–10 minutes). Later starts take seconds. Your browser opens the classroom at **http://localhost:3000** (another number like 3001 if 3000 is busy):

1. **Connect your AI**: choose ChatGPT, Claude or an API key, then click *Test & continue*.
2. **Tell us about your child**: four quick steps.
3. **Start learning**: tap a suggested lesson or type any topic.

**Update:** download the new ZIP, then run `bash start.sh --update` (Windows: `start.bat -Update`). Your classes and profiles are kept.

Developers can also `git clone` the repository and run `./start.sh`. To build the app from source instead of downloading it, run `./start.sh --rebuild` (needs about 20 GB free and 10–20 minutes).

### Using your Claude subscription

The classroom runs in Docker, but your Claude sign-in lives on your computer. The start script therefore runs a tiny helper (`vz-helper/vz-helper.mjs`, no dependencies) that passes lesson requests to the official Claude Code CLI:

```bash
npm install -g @anthropic-ai/claude-code
```

Then pick **Claude subscription** in *AI setup* and click **Sign in with Claude**: the official Claude sign-in page opens in your browser. The helper only accepts requests carrying the secret token that the start script generated in `.env.local`. It never sees your password. The same helper can also use the **Codex CLI** (`codex login`) as a fallback for ChatGPT.

> Subscription plans have usage limits. A full class makes many requests, so a long class can use a noticeable share of your plan's allowance. Use these options for your own family only: don't share your install with other people.

## FAQ

**Where is my data?** In Docker volumes on your computer (`openmaic-data` and `openmaic-postgres`). Stopping keeps it. `docker compose down -v` deletes it.

**Can the AI make mistakes?** Yes. Watch the first few classes with your child and compare with the textbook. The tutor is told to keep everything age-appropriate and to stay on learning, but you know your child best.

**Voices?** The teacher speaks with Kokoro, a free natural-voice engine that runs on your computer (the `voice` container). Change a child's voice in *Edit profile & tutor*. Tamil-script lessons fall back to your browser's voice.

**Change the AI or a child's profile later?** Click the child's name on the home page. The menu has *Edit profile & tutor*, *Add another child* and *AI setup*.

## Credits

Vickyzomine AI Classroom is built on **[OpenMAIC](https://github.com/THU-MAIC/OpenMAIC)** (Open Multi-Agent Interactive Classroom) by the THU-MAIC team at Tsinghua University, released under the MIT License. All of OpenMAIC's classroom features (multi-agent teaching, slides, whiteboard, interactive scenes, quizzes, export) come from that project. See [NOTICE](NOTICE) and [LICENSE](LICENSE). The original README is in [README.openmaic.md](README.openmaic.md).

Made with ❤️ by [@vickyzomine](https://www.instagram.com/vickyzomine/) · AI தமிழன்
