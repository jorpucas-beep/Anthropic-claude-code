# Prompt Master

Turns the rough prompt you've typed into a clear, well-structured one before you send it.

- Press the **✨ Prompt master** button just above the prompt box. You can also run `/prompt-master`, or press `p` while the band has focus.
- The rewritten prompt replaces your draft in the box. Read it, edit it if you want, then press Enter.
- **Undo** puts your original draft back.
- Press the button again while it's working to cancel.

The rewrite uses Claude Sonnet through your session (it counts toward `/cost`). It keeps your facts, code and constraints, and it doesn't add new requirements.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install prompt-master --marketplace jorpucas-beep/Anthropic-claude-code
```

From a shell:

```
claude plugin install prompt-master --marketplace jorpucas-beep/Anthropic-claude-code
```

In the desktop app: click + next to the prompt box, then Plugins, Add marketplace with `jorpucas-beep/Anthropic-claude-code`, then Add plugin.
