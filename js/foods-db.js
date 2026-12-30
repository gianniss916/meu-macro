// Base brasileira enxuta (referencia TACO / rotulos padrao)
// Todos os macros sao referentes a baseQty (ex: 100g, 100ml ou 1 un)
export const COMMON_FOODS = [
  // Proteinas
  { id: 't_frango_peito', name: 'Peito de frango grelhado', unit: 'g', baseQty: 100, defaultQty: 150, kcal: 159, p: 32.0, c: 0, f: 2.5, cat: 'Proteína' },
  { id: 't_frango_desfiado', name: 'Frango desfiado cozido', unit: 'g', baseQty: 100, defaultQty: 120, kcal: 163, p: 31.5, c: 0, f: 3.2, cat: 'Proteína' },
  { id: 't_sobrecoxa', name: 'Sobrecoxa de frango assada s/ pele', unit: 'g', baseQty: 100, defaultQty: 150, kcal: 192, p: 26.0, c: 0, f: 9.2, cat: 'Proteína' },
  { id: 't_patinho', name: 'Patinho bovino moído refogado', unit: 'g', baseQty: 100, defaultQty: 150, kcal: 219, p: 35.9, c: 0, f: 7.3, cat: 'Proteína' },
  { id: 't_alcatra', name: 'Alcatra grelhada s/ gordura', unit: 'g', baseQty: 100, defaultQty: 150, kcal: 212, p: 31.9, c: 0, f: 8.6, cat: 'Proteína' },
  { id: 't_coxao_mole', name: 'Coxão mole cozido', unit: 'g', baseQty: 100, defaultQty: 150, kcal: 219, p: 32.4, c: 0, f: 8.9, cat: 'Proteína' },
  { id: 't_lombo_suino', name: 'Lombo suíno assado', unit: 'g', baseQty: 100, defaultQty: 150, kcal: 210, p: 35.7, c: 0, f: 6.4, cat: 'Proteína' },
  { id: 't_tilapia', name: 'Filé de tilápia grelhado', unit: 'g', baseQty: 100, defaultQty: 150, kcal: 128, p: 26.0, c: 0, f: 2.7, cat: 'Proteína' },
  { id: 't_salmao', name: 'Salmão grelhado', unit: 'g', baseQty: 100, defaultQty: 150, kcal: 243, p: 26.1, c: 0, f: 14.5, cat: 'Proteína' },
  { id: 't_atum_agua', name: 'Atum sólido em água (drenado)', unit: 'g', baseQty: 100, defaultQty: 120, kcal: 118, p: 26.2, c: 0, f: 1.0, cat: 'Proteína' },
  { id: 't_ovo_un', name: 'Ovo de galinha inteiro', unit: 'un', baseQty: 1, defaultQty: 2, kcal: 74, p: 6.5, c: 0.6, f: 5.0, cat: 'Proteína' },
  { id: 't_clara_un', name: 'Clara de ovo cozida', unit: 'un', baseQty: 1, defaultQty: 3, kcal: 17, p: 3.6, c: 0.2, f: 0.1, cat: 'Proteína' },
  { id: 't_whey_conc', name: 'Whey Protein concentrado', unit: 'g', baseQty: 30, defaultQty: 30, kcal: 120, p: 24.0, c: 3.0, f: 1.5, cat: 'Proteína' },
  { id: 't_whey_iso', name: 'Whey Protein isolado', unit: 'g', baseQty: 30, defaultQty: 30, kcal: 110, p: 27.0, c: 0.5, f: 0.2, cat: 'Proteína' },
  { id: 't_queijo_minas', name: 'Queijo minas frescal', unit: 'g', baseQty: 100, defaultQty: 40, kcal: 264, p: 17.4, c: 3.2, f: 20.2, cat: 'Laticínio' },
  { id: 't_cottage', name: 'Queijo cottage', unit: 'g', baseQty: 100, defaultQty: 60, kcal: 98, p: 11.1, c: 3.4, f: 4.3, cat: 'Laticínio' },
  { id: 't_mussarela', name: 'Queijo muçarela', unit: 'g', baseQty: 100, defaultQty: 30, kcal: 330, p: 22.6, c: 3.0, f: 25.2, cat: 'Laticínio' },
  { id: 't_requeijao_light', name: 'Requeijão cremoso light', unit: 'g', baseQty: 100, defaultQty: 30, kcal: 180, p: 10.0, c: 4.0, f: 13.5, cat: 'Laticínio' },
  { id: 't_iogurte_desn', name: 'Iogurte natural desnatado', unit: 'g', baseQty: 100, defaultQty: 170, kcal: 41, p: 3.8, c: 5.8, f: 0.3, cat: 'Laticínio' },
  { id: 't_iogurte_int', name: 'Iogurte natural integral', unit: 'g', baseQty: 100, defaultQty: 170, kcal: 63, p: 3.5, c: 4.7, f: 3.3, cat: 'Laticínio' },
  { id: 't_leite_desn', name: 'Leite desnatado', unit: 'ml', baseQty: 100, defaultQty: 200, kcal: 35, p: 3.4, c: 4.9, f: 0.2, cat: 'Laticínio' },
  { id: 't_leite_int', name: 'Leite integral', unit: 'ml', baseQty: 100, defaultQty: 200, kcal: 61, p: 3.2, c: 4.7, f: 3.3, cat: 'Laticínio' },
  { id: 't_peito_peru', name: 'Peito de peru defumado', unit: 'g', baseQty: 100, defaultQty: 50, kcal: 104, p: 20.0, c: 2.0, f: 1.8, cat: 'Proteína' },
  { id: 't_presunto', name: 'Presunto magro', unit: 'g', baseQty: 100, defaultQty: 40, kcal: 112, p: 18.0, c: 1.5, f: 3.5, cat: 'Proteína' },
  { id: 't_tofu', name: 'Tofu firme', unit: 'g', baseQty: 100, defaultQty: 100, kcal: 76, p: 8.1, c: 1.9, f: 4.8, cat: 'Proteína' },

  // Carboidratos & graos
  { id: 't_arroz_branco', name: 'Arroz branco cozido', unit: 'g', baseQty: 100, defaultQty: 150, kcal: 128, p: 2.5, c: 28.1, f: 0.2, cat: 'Carboidrato' },
  { id: 't_arroz_int', name: 'Arroz integral cozido', unit: 'g', baseQty: 100, defaultQty: 150, kcal: 124, p: 2.6, c: 25.8, f: 1.0, cat: 'Carboidrato' },
  { id: 't_feijao_carioca', name: 'Feijão carioca cozido', unit: 'g', baseQty: 100, defaultQty: 100, kcal: 76, p: 4.8, c: 13.6, f: 0.5, cat: 'Carboidrato' },
  { id: 't_feijao_preto', name: 'Feijão preto cozido', unit: 'g', baseQty: 100, defaultQty: 100, kcal: 77, p: 4.5, c: 14.0, f: 0.5, cat: 'Carboidrato' },
  { id: 't_batata_ing', name: 'Batata inglesa cozida', unit: 'g', baseQty: 100, defaultQty: 150, kcal: 52, p: 1.2, c: 11.9, f: 0.1, cat: 'Carboidrato' },
  { id: 't_batata_doce', name: 'Batata doce cozida', unit: 'g', baseQty: 100, defaultQty: 150, kcal: 77, p: 0.6, c: 18.4, f: 0.1, cat: 'Carboidrato' },
  { id: 't_mandioca', name: 'Mandioca (aipim) cozida', unit: 'g', baseQty: 100, defaultQty: 120, kcal: 125, p: 0.6, c: 30.1, f: 0.3, cat: 'Carboidrato' },
  { id: 't_macarrao', name: 'Macarrão cozido', unit: 'g', baseQty: 100, defaultQty: 150, kcal: 131, p: 5.0, c: 25.0, f: 1.1, cat: 'Carboidrato' },
  { id: 't_aveia', name: 'Aveia em flocos', unit: 'g', baseQty: 100, defaultQty: 40, kcal: 394, p: 13.9, c: 66.6, f: 8.5, cat: 'Carboidrato' },
  { id: 't_pao_frances', name: 'Pão francês', unit: 'un', baseQty: 1, defaultQty: 1, kcal: 150, p: 4.0, c: 29.3, f: 1.5, cat: 'Carboidrato' },
  { id: 't_pao_forma_int', name: 'Pão de forma integral (fatia)', unit: 'un', baseQty: 1, defaultQty: 2, kcal: 63, p: 2.5, c: 11.5, f: 0.8, cat: 'Carboidrato' },
  { id: 't_pao_forma', name: 'Pão de forma tradicional (fatia)', unit: 'un', baseQty: 1, defaultQty: 2, kcal: 68, p: 2.1, c: 12.8, f: 0.9, cat: 'Carboidrato' },
  { id: 't_tapioca', name: 'Goma de tapioca hidratada', unit: 'g', baseQty: 100, defaultQty: 60, kcal: 240, p: 0, c: 60.0, f: 0, cat: 'Carboidrato' },
  { id: 't_cuscuz', name: 'Cuscuz de milho cozido', unit: 'g', baseQty: 100, defaultQty: 150, kcal: 113, p: 2.2, c: 25.3, f: 0.7, cat: 'Carboidrato' },
  { id: 't_granola', name: 'Granola tradicional', unit: 'g', baseQty: 100, defaultQty: 40, kcal: 421, p: 9.8, c: 67.5, f: 12.4, cat: 'Carboidrato' },
  { id: 't_mel', name: 'Mel de abelha', unit: 'g', baseQty: 100, defaultQty: 20, kcal: 309, p: 0.3, c: 84.0, f: 0, cat: 'Carboidrato' },
  { id: 't_doce_leite', name: 'Doce de leite cremoso', unit: 'g', baseQty: 100, defaultQty: 25, kcal: 306, p: 5.5, c: 59.5, f: 6.0, cat: 'Carboidrato' },

  // Frutas
  { id: 't_banana_prata', name: 'Banana prata', unit: 'g', baseQty: 100, defaultQty: 100, kcal: 98, p: 1.3, c: 26.0, f: 0.1, cat: 'Fruta' },
  { id: 't_banana_nanica', name: 'Banana nanica', unit: 'g', baseQty: 100, defaultQty: 100, kcal: 92, p: 1.4, c: 23.8, f: 0.1, cat: 'Fruta' },
  { id: 't_maca', name: 'Maçã com casca', unit: 'g', baseQty: 100, defaultQty: 130, kcal: 56, p: 0.3, c: 15.2, f: 0.2, cat: 'Fruta' },
  { id: 't_mamao', name: 'Mamão papaia', unit: 'g', baseQty: 100, defaultQty: 150, kcal: 40, p: 0.5, c: 10.4, f: 0.1, cat: 'Fruta' },
  { id: 't_laranja', name: 'Laranja pera', unit: 'g', baseQty: 100, defaultQty: 140, kcal: 37, p: 1.0, c: 8.9, f: 0.1, cat: 'Fruta' },
  { id: 't_morango', name: 'Morango fresco', unit: 'g', baseQty: 100, defaultQty: 120, kcal: 30, p: 0.9, c: 6.8, f: 0.3, cat: 'Fruta' },
  { id: 't_melancia', name: 'Melancia', unit: 'g', baseQty: 100, defaultQty: 200, kcal: 33, p: 0.9, c: 8.1, f: 0.1, cat: 'Fruta' },
  { id: 't_uva', name: 'Uva fresca', unit: 'g', baseQty: 100, defaultQty: 120, kcal: 53, p: 0.7, c: 13.6, f: 0.2, cat: 'Fruta' },
  { id: 't_abacaxi', name: 'Abacaxi', unit: 'g', baseQty: 100, defaultQty: 150, kcal: 48, p: 0.9, c: 12.3, f: 0.1, cat: 'Fruta' },
  { id: 't_manga', name: 'Manga palmer', unit: 'g', baseQty: 100, defaultQty: 150, kcal: 72, p: 0.4, c: 19.4, f: 0.2, cat: 'Fruta' },

  // Gorduras & oleaginosas
  { id: 't_azeite', name: 'Azeite de oliva extra virgem', unit: 'g', baseQty: 100, defaultQty: 10, kcal: 884, p: 0, c: 0, f: 100.0, cat: 'Gordura' },
  { id: 't_manteiga', name: 'Manteiga com sal', unit: 'g', baseQty: 100, defaultQty: 10, kcal: 726, p: 0.4, c: 0.1, f: 82.4, cat: 'Gordura' },
  { id: 't_pasta_amendoim', name: 'Pasta de amendoim integral', unit: 'g', baseQty: 100, defaultQty: 20, kcal: 598, p: 25.0, c: 16.0, f: 49.0, cat: 'Gordura' },
  { id: 't_amendoim', name: 'Amendoim torrado s/ sal', unit: 'g', baseQty: 100, defaultQty: 30, kcal: 585, p: 25.8, c: 16.1, f: 49.2, cat: 'Gordura' },
  { id: 't_castanha_para', name: 'Castanha-do-pará', unit: 'g', baseQty: 100, defaultQty: 15, kcal: 643, p: 14.5, c: 15.1, f: 63.5, cat: 'Gordura' },
  { id: 't_castanha_caju', name: 'Castanha de caju torrada', unit: 'g', baseQty: 100, defaultQty: 25, kcal: 570, p: 18.5, c: 29.1, f: 46.3, cat: 'Gordura' },
  { id: 't_abacate', name: 'Abacate', unit: 'g', baseQty: 100, defaultQty: 100, kcal: 96, p: 1.2, c: 6.0, f: 8.4, cat: 'Gordura' },
  { id: 't_chia', name: 'Semente de chia', unit: 'g', baseQty: 100, defaultQty: 15, kcal: 486, p: 16.5, c: 42.1, f: 30.7, cat: 'Gordura' },
  { id: 't_choc_70', name: 'Chocolate amargo 70%', unit: 'g', baseQty: 100, defaultQty: 25, kcal: 560, p: 7.8, c: 45.0, f: 40.0, cat: 'Gordura' },

  // Vegetais & bebidas
  { id: 't_brocolis', name: 'Brócolis cozido', unit: 'g', baseQty: 100, defaultQty: 100, kcal: 25, p: 2.1, c: 4.4, f: 0.5, cat: 'Vegetal' },
  { id: 't_alface', name: 'Alface crespa', unit: 'g', baseQty: 100, defaultQty: 50, kcal: 11, p: 1.3, c: 1.7, f: 0.2, cat: 'Vegetal' },
  { id: 't_tomate', name: 'Tomate cru', unit: 'g', baseQty: 100, defaultQty: 100, kcal: 15, p: 1.1, c: 3.1, f: 0.2, cat: 'Vegetal' },
  { id: 't_cenoura', name: 'Cenoura cozida', unit: 'g', baseQty: 100, defaultQty: 80, kcal: 30, p: 0.8, c: 6.7, f: 0.2, cat: 'Vegetal' },
  { id: 't_abobrinha', name: 'Abobrinha italiana cozida', unit: 'g', baseQty: 100, defaultQty: 100, kcal: 15, p: 1.1, c: 3.0, f: 0.2, cat: 'Vegetal' },
  { id: 't_pepino', name: 'Pepino cru', unit: 'g', baseQty: 100, defaultQty: 80, kcal: 10, p: 0.9, c: 2.0, f: 0.1, cat: 'Vegetal' },
  { id: 't_cafe_preto', name: 'Café coado sem açúcar', unit: 'ml', baseQty: 100, defaultQty: 150, kcal: 2, p: 0.1, c: 0.3, f: 0, cat: 'Bebida' },
  { id: 't_suco_laranja', name: 'Suco de laranja natural', unit: 'ml', baseQty: 100, defaultQty: 250, kcal: 45, p: 0.7, c: 10.4, f: 0.2, cat: 'Bebida' }
];

export function normalizeText(str = '') {
  return String(str)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function scaleFoodMacros(food, qty) {
  const base = Number(food.baseQty) || 100;
  const amount = Number(qty) || 0;
  const ratio = amount / base;
  return {
    kcal: Math.round((Number(food.kcal) || 0) * ratio),
    p: Math.round((Number(food.p) || 0) * ratio * 10) / 10,
    c: Math.round((Number(food.c) || 0) * ratio * 10) / 10,
    f: Math.round((Number(food.f) || 0) * ratio * 10) / 10
  };
}

export function searchAllFoods(query, customFoods = [], recipes = []) {
  const q = normalizeText(query);
  const customList = customFoods.map((f) => ({ ...f, source: 'custom' }));
  const recipeList = recipes.map((r) => ({ ...r, source: 'recipe' }));
  const commonList = COMMON_FOODS.map((f) => ({ ...f, source: 'common' }));

  const combined = [...customList, ...recipeList, ...commonList];
  if (!q) return combined;

  const tokens = q.split(/\s+/).filter(Boolean);
  return combined
    .filter((item) => {
      const hay = normalizeText(`${item.name} ${item.cat || ''}`);
      return tokens.every((t) => hay.includes(t));
    })
    .sort((a, b) => {
      // Prioriza custom e receitas, depois match no comeco do nome
      const sourceRank = { custom: 0, recipe: 1, common: 2 };
      const aStarts = normalizeText(a.name).startsWith(q) ? 0 : 1;
      const bStarts = normalizeText(b.name).startsWith(q) ? 0 : 1;
      if (aStarts !== bStarts) return aStarts - bStarts;
      return sourceRank[a.source] - sourceRank[b.source];
    });
}
