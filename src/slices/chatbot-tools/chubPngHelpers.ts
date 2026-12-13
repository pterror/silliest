import type { ChubCard } from "./chub";
import { chubCardToTavernCard } from "./chubHelpers";
import { decode } from "fast-png";
import { assertOk } from "../../lib/http";
import type { TavernCardV2 } from "./types";
import { encodeTavernCardPng } from "./characterCardPng";

export async function chubCardToTavernCardFile(
  card: ChubCard<true>,
  tavernCard?: TavernCardV2,
): Promise<File> {
  tavernCard ??= chubCardToTavernCard(card);
  const imageResponse = await assertOk(await fetch(card.max_res_url));
  const image = decode(await imageResponse.arrayBuffer());
  return new File(
    [encodeTavernCardPng(image, tavernCard)],
    `main_${card.fullPath.replace(/.+[/]/, "")}_spec_v2.png`,
    { type: "image/png" },
  );
}
