# Improvements plan

## Knowledge base follow-ups

**Revisit when it hurts:**

- **Formatting.** The body supports headings, bullet and numbered lists with sublists, bold, italic, links and paragraphs. Bold and italic don't nest. Tables, images and raw HTML aren't supported. Revisit only if this feels limiting.
- **Size.** The list endpoint returns every entry in full and search runs in the browser. That suits a few dozen entries. Revisit if the collection grows well past that.
- **Offline.** Entries can be read offline once they've been loaded, because the whole query cache is persisted. Editing them offline isn't supported. The shopping list is the only offline-first area, because it's used in a shop.
- **Multi-user.** The `knowledge_entries` table gets an `owner_id` like ideas and tags do.

**Later, if it proves useful:** link an entry from a recipe ("see: potato types"), and a quick search from the recipe page. Both need a way to reference entries by id.
