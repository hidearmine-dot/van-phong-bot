# Bot office (van-phong-bot)

[Tiếng Việt](README.md)

A game page that runs on your computer. Your Orca bots are characters in an office, so you can see who is working, who is waiting for you, and who is idle. Click a bot to read its chat and send it work. The interface is in Vietnamese.

![Bot office](docs/anh/van-phong.png)

Free and open source under the MIT license.

## Try it in a few minutes, without Orca

No GitHub account and no coding needed.

1. Install [Node.js](https://nodejs.org) 22 or newer, if you do not have it.
2. At the top of this page on GitHub, choose the green **Code** button, then **Download ZIP**. Unzip the file.
3. Open the unzipped folder until you see `start.mjs`, then open a terminal there:
   - Windows: click the folder window's address bar, type `cmd`, press Enter.
   - macOS: right-click the folder in Finder and choose **New Terminal at Folder**.
4. Type this and press Enter. There are no packages to install:

```
node start.mjs --demo
```

An office opens in your browser. All data is made up and nothing reaches a real bot. If the browser does not open, open the address printed in the terminal. Close the terminal window to stop.

## Run it with your own bots

Needs Orca installed, with at least one bot.

```
node start.mjs
```

In this mode, messages typed in the game go to real bots, which can run commands on your computer. The page listens on `127.0.0.1` only. Phone access is off by default.

Built on Windows. macOS and Linux have not been tried on real machines.

## What is in the office

- **Task board** (key B): waiting for you, working, on hold, just finished. Each column scrolls to its last card.
- **Subtasks**: in a bot's chat list, press **+ Việc con** (subtask) under an open chat. The game sends one message to that chat asking the bot to hand the task to a worker. Whether it does is up to the bot.
- **Putting away**: press **Cất** to tidy the list, and reopen from **Đã cất**. Putting a subtask away only hides it in the game. Putting a chat away closes it in Orca; if Orca refuses, the game says why.
- **Project chat**: a project whose repository has been added to Orca gets a button to chat with it directly. New chats come in two kinds. **Hỏi và xem** (ask and look) only *tells* the assistant not to change anything; **it is not a lock**. **Làm thay đổi** (make changes) creates a separate worktree in Orca, which **is not cleaned up automatically**: delete it in Orca when you are done. Chats and work of a bot marked `"rieng": true` never appear here.
- **Deliveries** (key R): finished work waits at the lobby desk. Look at each item, then approve it or ask for a redo. Nothing is sent until you press a button, and you get 5 seconds to undo.
- **Taste notes**: your comments are kept in `du-lieu/so-gu.md` for bots to read before their next task. Set `"rieng": true` on a bot in `van-phong.json` to keep its notes out of that file.
- **Product room** (key V): one stand per project. A lit lamp means running work or something new, a red bell means it is stuck, a cloth means it has been idle.
- **Who needs something**: a hint when a bot lacks permission, was sent back repeatedly, has an overlong chat, or has been idle for 7 days.
- **Newcomers**: create a bot in Orca and a new character walks in, with a "Mới" (new) sign for 24 hours. Delete the bot and the character leaves.
- **Decision meeting** (menu): ask one question, three bots answer separately, one of them argues against. You decide, and two weeks later the game asks whether it was the right call. Each meeting opens three new chats with real bots.
- **Promotion**: after 10 approvals in a row on one project, the game suggests letting that bot act first and report later. It needs your consent, and one redo cancels it. Money, deleting data, merging, deploying and public posts still need your approval.
- **Friday**: a four-line summary of the week, and an optional letterbox where bots write feedback for you.
- **Skill shelf** (bookshelf in the director's room, or the menu): your skills shown as books you can hand to a bot. It starts with four sample books; to show yours, create `du-lieu/tu-sach.json` containing `{"thuMuc": "D:/my-skills"}`.

![Project chat: your chats, workers sent by bots, and the two kinds of new chat](docs/anh/chat-du-an.webp)

![A new bot walks to its desk with a "Mới" sign](docs/anh/nguoi-moi.webp)

![Decision meeting: three answers, one against](docs/anh/hop-quyet.webp)

![Skill shelf with the sample books](docs/anh/tu-sach.webp)

## Customize

The office has 19 desks, then 19 standing places, assigned automatically. To add your own character, add an image folder under `game/assets/nhan-vat/` (see [bridge/README.md](bridge/README.md), in Vietnamese). To change the office name, rooms, looks or project names, edit `du-lieu/van-phong.json` (created on first run) and reload the page; see [van-phong.mau.json](van-phong.mau.json). Floor plan: [floor-plan.js](game/assets/data/floor-plan.js). Details, in Vietnamese: [game/README.md](game/README.md).

## Contribute

- **Ideas and bugs:** open an [Issue](https://github.com/hidearmine-dot/van-phong-bot/issues/new/choose).
- **Code:** **Fork** the repository, then open a **Pull request**. Steps are in [CONTRIBUTING.md](CONTRIBUTING.md) (Vietnamese; English pull requests are welcome).

The repository owner decides which features get in. Security reports: [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE). Third-party notices, and art and audio sources: [CREDITS.md](CREDITS.md).
