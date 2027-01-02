import type { DatabaseSchema, User } from '../../shared/types'
import { toIso } from './util'
import { insertRecipeStatements, listRecipes } from './recipes'
import { listTags } from './tags'
import { getConfig } from './config'
import { getShoppingList, shoppingListStatements } from './shopping-list'
import { ideaStatements, listIdeas } from './ideas'
import { knowledgeStatements, listEntries } from './knowledge'
import type { Db, DbStatement } from './types'

/** Everything the user owns, plus their settings. */
export async function exportAll(db: Db, user: User): Promise<DatabaseSchema> {
  const [recipes, tags, userConfig, shoppingList, ideas, knowledge] = await Promise.all([
    listRecipes(db, user.id),
    listTags(db, user.id),
    getConfig(db, user),
    getShoppingList(db, user.id),
    listIdeas(db, user.id),
    listEntries(db, user.id),
  ])
  // The client types dates as Date, but they cross the wire as ISO strings. The owner is an
  // internal id that means nothing in another database, so a file doesn't carry it.
  return {
    recipes: recipes.map((recipe) => ({
      ...recipe,
      ownerId: undefined,
    })) as unknown as DatabaseSchema['recipes'],
    tags,
    userConfig,
    shoppingList,
    ideas,
    knowledge,
  }
}

/**
 * Replaces everything the user owns with the given data, in one transaction. The language and the
 * feature switches and the bottom bar the file carries go to the user. A file never turns contributions on, since that
 * opens a public form.
 */
export async function importAll(db: Db, user: User, data: DatabaseSchema): Promise<void> {
  const tagIds = new Set(data.tags.map((tag) => tag.id))
  const { contributions: _contributions, ...features } = data.userConfig.features ?? {}

  const statements: DbStatement[] = [
    db.prepare('DELETE FROM recipes WHERE owner_id = ?').bind(user.id),
    db.prepare('DELETE FROM tags WHERE owner_id = ?').bind(user.id),
    ...data.tags.map((tag) =>
      db
        .prepare('INSERT INTO tags (id, display_name, owner_id) VALUES (?, ?, ?)')
        .bind(tag.id, tag.displayName, user.id)
    ),
    ...data.recipes.flatMap((recipe) =>
      insertRecipeStatements(
        db,
        user.id,
        recipe.id,
        { ...recipe, tags: recipe.tags.filter((tag) => tagIds.has(tag.id)) },
        toIso(recipe.createdAt),
        toIso(recipe.updatedAt)
      )
    ),
    db
      .prepare('UPDATE users SET language = ? WHERE id = ?')
      .bind(data.userConfig.language, user.id),
    ...(data.userConfig.bottomNav
      ? [
          db
            .prepare('UPDATE users SET bottom_nav = ? WHERE id = ?')
            .bind(JSON.stringify(data.userConfig.bottomNav), user.id),
        ]
      : []),
    ...(Object.keys(features).length > 0
      ? [
          db
            .prepare('UPDATE users SET features = json_patch(features, ?) WHERE id = ?')
            .bind(JSON.stringify(features), user.id),
        ]
      : []),
    ...shoppingListStatements(db, user.id, data.shoppingList ?? []),
    ...ideaStatements(db, user.id, data.ideas ?? []),
    ...knowledgeStatements(db, user.id, data.knowledge ?? []),
  ]
  await db.batch(statements)
}
