# Prompt Master

Turns the rough prompt you've typed into a clear, well-structured one before you send it.

- Press the **✨ Prompt master** button just above the prompt box. You can also run `/prompt-master`, or press `p` while the band has focus.
- The rewritten prompt replaces your draft in the box. Read it, edit it if you want, then press Enter.
- **Undo** puts your original draft back.
- Press the button again while it's working to cancel.
- **🩺 Mejorar prompt** (or `/mejorar`, or `m`) sends your draft to your own `mejorar-prompt` skill instead: Claude asks what's missing, then gives you the improved prompt ready to copy. If you don't have that skill, Claude improves the prompt on its own.

The rewrite uses Claude Sonnet through your session (it counts toward `/cost`). It keeps your facts, code and constraints, and it doesn't add new requirements.
