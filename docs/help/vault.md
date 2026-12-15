# Vault

The vault keeps the secrets your bots use, in Settings > Vault. A bot never
sees a stored value, and a value is never shown again after you save it.
Nothing is saved until you add it or a bot asks you for one.

- API key: sent only to its site, as a bearer token, a named header or basic
  auth. The bot calls the site and the key is added on the way out.
- Login: a username, a password and any other fields, filled only into pages
  on that site's origin. Add a field named "one-time code" with the site's
  authenticator key and the bot fills two-step codes too.
- Variable: put into a bot's own shell on its computer, where its commands can
  read it. Use it only for tools that need an environment variable.
- When a bot needs a credential, it asks with a card: what you type there goes
  straight to the vault, not into the chat.
- Text from outside (mail, web pages, other people) can never make a bot send
  a secret somewhere else.
