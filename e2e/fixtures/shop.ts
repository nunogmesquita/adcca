import { randomUUID } from "node:crypto";
import { sql } from "./backend";

export interface SeededArticle {
	readonly id: string;
	readonly name: string;
}

/** An article on sale in the Loja, with a name of its own so parallel specs don't share it. */
export function seedArticle(name: string, price: string, sizes: string[] = []): SeededArticle {
	const id = randomUUID();
	const article = { id, name: `${name} ${id.slice(0, 6)}` };
	const available = sizes.length > 0 ? `ARRAY[${sizes.map((s) => `'${s}'`).join(",")}]` : "NULL";
	sql(`
		INSERT INTO equipment_items (id, name, category, price, available_sizes, in_shop)
		VALUES ('${id}', '${article.name}', 'Acessórios', ${price}, ${available}, TRUE);
	`);
	return article;
}
