import fs from 'node:fs/promises';
import path from 'node:path';

const ENDPOINT = 'https://graphql.pokeapi.co/v1beta2';

const TYPE_JA = {
  normal: 'ノーマル',
  fire: 'ほのお',
  water: 'みず',
  electric: 'でんき',
  grass: 'くさ',
  ice: 'こおり',
  fighting: 'かくとう',
  poison: 'どく',
  ground: 'じめん',
  flying: 'ひこう',
  psychic: 'エスパー',
  bug: 'むし',
  rock: 'いわ',
  ghost: 'ゴースト',
  dragon: 'ドラゴン',
  dark: 'あく',
  steel: 'はがね',
  fairy: 'フェアリー',
};

const GROWTH_RATE_JA = {
  'slow-then-very-fast': '60万タイプ',
  fast: '80万タイプ',
  medium: '100万タイプ',
  'medium-slow': '105万タイプ',
  slow: '125万タイプ',
  'fast-then-very-slow': '164万タイプ',
};

const STAT_SHORT_JA = {
  1: 'HP',
  2: 'こうげき',
  3: 'ぼうぎょ',
  4: 'とくこう',
  5: 'とくぼう',
  6: 'すばやさ',
};

const EGG_GROUP_JA = {
  monster: 'かいじゅう',
  water1: 'すいちゅう1',
  bug: 'むし',
  flying: 'ひこう',
  ground: 'りくじょう',
  fairy: 'ようせい',
  plant: 'しょくぶつ',
  humanshape: 'ひとがた',
  water3: 'すいちゅう3',
  mineral: 'こうぶつ',
  indeterminate: 'ふていけい',
  water2: 'すいちゅう2',
  ditto: 'メタモン',
  dragon: 'ドラゴン',
  'no-eggs': 'タマゴ未発見',
};

function pickJa(list, field = 'name') {
  if (!Array.isArray(list) || list.length === 0) return '';
  const ja = list.find((item) => item.language_id === 11);
  if (ja && ja[field]) return ja[field];
  const hrkt = list.find((item) => item.language_id === 1);
  if (hrkt && hrkt[field]) return hrkt[field];
  return '';
}

function cleanFlavorText(text, pokemonName) {
  if (!text) return '';
  let cleaned = text.replace(/[\r\n\f]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (pokemonName) {
    cleaned = cleaned.split(pokemonName).join('〇〇〇');
  }
  return cleaned;
}

const QUERY = `
query FetchPokemonBatch($limit: Int!, $offset: Int!) {
  pokemonspecies(limit: $limit, offset: $offset, order_by: { id: asc }) {
    id
    generation_id
    capture_rate
    is_legendary
    is_mythical
    evolves_from_species_id
    evolution_chain_id
    growthrate {
      name
    }
    pokemonegggroups {
      egggroup {
        name
        egggroupnames(where: { language_id: { _in: [11, 1] } }) {
          name
          language_id
        }
      }
    }
    pokemonspeciesnames(where: { language_id: { _in: [11, 1] } }) {
      name
      genus
      language_id
    }
    pokemonspeciesflavortexts(
      where: { language_id: { _in: [11, 1] } }
      order_by: { version_id: desc }
      limit: 6
    ) {
      flavor_text
      language_id
    }
    pokemons(where: { is_default: { _eq: true } }) {
      height
      weight
      pokemontypes(order_by: { slot: asc }) {
        type {
          name
        }
      }
      pokemonstats(order_by: { stat_id: asc }) {
        base_stat
        effort
        stat_id
      }
      pokemonabilities(order_by: { slot: asc }) {
        is_hidden
        ability {
          abilitynames(where: { language_id: { _in: [11, 1] } }) {
            name
            language_id
          }
        }
      }
      pokemonmoves(
        where: { move_learn_method_id: { _eq: 1 }, level: { _gt: 0 } }
        distinct_on: move_id
      ) {
        level
        move {
          movenames(where: { language_id: { _in: [11, 1] } }) {
            name
            language_id
          }
        }
      }
      encounters(limit: 15) {
        locationarea {
          location {
            locationnames(where: { language_id: { _in: [11, 1] } }) {
              name
              language_id
            }
          }
        }
      }
    }
  }
}
`;

async function fetchBatch(limit, offset) {
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: QUERY,
      variables: { limit, offset },
    }),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${await res.text()}`);
  }
  const json = await res.json();
  if (json.errors) {
    throw new Error(`GraphQL errors: ${JSON.stringify(json.errors)}`);
  }
  return json.data.pokemonspecies;
}

async function main() {
  const allSpecies = [];
  const batchSize = 150;
  let offset = 0;

  console.log('Fetching Pokemon data from PokeAPI GraphQL...');
  while (true) {
    const batch = await fetchBatch(batchSize, offset);
    if (!batch || batch.length === 0) break;
    allSpecies.push(...batch);
    console.log(`  Fetched ${allSpecies.length} species...`);
    if (batch.length < batchSize) break;
    offset += batchSize;
  }

  // Build parent->children map for evolution stages
  const childrenMap = new Map();
  for (const sp of allSpecies) {
    if (sp.evolves_from_species_id) {
      const parentId = sp.evolves_from_species_id;
      if (!childrenMap.has(parentId)) childrenMap.set(parentId, []);
      childrenMap.get(parentId).push(sp.id);
    }
  }
  const speciesById = new Map(allSpecies.map((s) => [s.id, s]));

  function getEvoStage(sp) {
    const hasParent = Boolean(sp.evolves_from_species_id);
    const hasChildren = (childrenMap.get(sp.id)?.length || 0) > 0;
    if (!hasParent && !hasChildren) return '無進化';
    if (!hasParent && hasChildren) return 'たね（未進化）';
    if (hasParent && hasChildren) return '1進化（中間）';
    // Final evolution: check if grandparent exists
    const parent = speciesById.get(sp.evolves_from_species_id);
    if (parent && parent.evolves_from_species_id) {
      return '2進化（最終）';
    }
    return '1進化（最終）';
  }

  const dataset = [];

  for (const sp of allSpecies) {
    const p = sp.pokemons?.[0];
    if (!p) continue;

    const name = pickJa(sp.pokemonspeciesnames, 'name');
    if (!name) continue;

    const genus = pickJa(sp.pokemonspeciesnames, 'genus') || 'ポケモン';
    const rawFlavor = pickJa(sp.pokemonspeciesflavortexts, 'flavor_text');
    const flavorText = cleanFlavorText(rawFlavor, name);

    const types = (p.pokemontypes || [])
      .map((t) => TYPE_JA[t.type.name] || t.type.name)
      .filter(Boolean);

    const statsArr = [0, 0, 0, 0, 0, 0];
    const evParts = [];
    for (const st of p.pokemonstats || []) {
      const idx = st.stat_id - 1;
      if (idx >= 0 && idx < 6) {
        statsArr[idx] = st.base_stat;
      }
      if (st.effort > 0) {
        evParts.push(`${STAT_SHORT_JA[st.stat_id]}+${st.effort}`);
      }
    }
    const bst = statsArr.reduce((a, b) => a + b, 0);

    const abilities = [];
    let hiddenAbility = null;
    for (const ab of p.pokemonabilities || []) {
      const abName = pickJa(ab.ability?.abilitynames, 'name');
      if (!abName) continue;
      if (ab.is_hidden) {
        hiddenAbility = abName;
      } else if (!abilities.includes(abName)) {
        abilities.push(abName);
      }
    }

    const eggGroups = (sp.pokemonegggroups || [])
      .map((eg) => {
        const key = eg.egggroup?.name;
        return EGG_GROUP_JA[key] || pickJa(eg.egggroup?.egggroupnames, 'name') || key;
      })
      .filter(Boolean);

    // Pick up to 4 iconic high-level level-up moves
    const sortedMoves = (p.pokemonmoves || [])
      .map((m) => ({
        level: m.level,
        name: pickJa(m.move?.movenames, 'name'),
      }))
      .filter((m) => m.name)
      .sort((a, b) => b.level - a.level);

    const moves = [];
    for (const m of sortedMoves) {
      if (!moves.includes(m.name)) {
        moves.push(m.name);
        if (moves.length >= 4) break;
      }
    }

    // Pick up to 2 Japanese encounter locations if available
    const encounters = [];
    for (const enc of p.encounters || []) {
      const locName = pickJa(enc.locationarea?.location?.locationnames, 'name');
      if (locName && !encounters.includes(locName)) {
        encounters.push(locName);
        if (encounters.length >= 2) break;
      }
    }

    dataset.push({
      id: sp.id,
      name,
      gen: sp.generation_id,
      types,
      stats: statsArr,
      bst,
      ev: evParts.join(' / ') || 'なし',
      abilities,
      hiddenAbility,
      height: Number((p.height / 10).toFixed(1)),
      weight: Number((p.weight / 10).toFixed(1)),
      captureRate: sp.capture_rate,
      growthRate: GROWTH_RATE_JA[sp.growthrate?.name] || sp.growthrate?.name || '',
      eggGroups,
      genus,
      flavorText,
      moves,
      encounters,
      evoStage: getEvoStage(sp),
      isLegendary: Boolean(sp.is_legendary),
      isMythical: Boolean(sp.is_mythical),
    });
  }

  const outPath = path.resolve('src/data/pokemon.json');
  await fs.mkdir(path.dirname(outPath), { recursive: true });
  await fs.writeFile(outPath, JSON.stringify(dataset), 'utf-8');

  const sizeKb = (Buffer.byteLength(JSON.stringify(dataset), 'utf-8') / 1024).toFixed(1);
  console.log(`Done! Saved ${dataset.length} Pokemon to ${outPath} (${sizeKb} KB).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
