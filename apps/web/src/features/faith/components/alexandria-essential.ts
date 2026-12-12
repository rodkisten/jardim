export const essentialWorks = [
  { title: 'Catecismo da Igreja Católica', author: 'Igreja Católica', category: 'Fundamentos', url: 'https://www.vatican.va/archive/cathechism_po/index_new/prima-pagina-cic_po.html', catalog: true },
  { title: 'Concílio Vaticano II', author: 'Igreja Católica', category: 'Magistério', url: 'https://www.vatican.va/archive/hist_councils/ii_vatican_council/index_po.htm', catalog: true },
  { title: 'Deus caritas est', author: 'Bento XVI · 2005', category: 'Magistério', url: 'https://www.vatican.va/content/benedict-xvi/pt/encyclicals/documents/hf_ben-xvi_enc_20051225_deus-caritas-est.html', catalog: false },
  { title: 'Spe salvi', author: 'Bento XVI · 2007', category: 'Magistério', url: 'https://www.vatican.va/content/benedict-xvi/pt/encyclicals/documents/hf_ben-xvi_enc_20071130_spe-salvi.html', catalog: false },
  { title: 'Fratelli tutti', author: 'Francisco · 2020', category: 'Doutrina social', url: 'https://www.vatican.va/content/francesco/pt/encyclicals/documents/papa-francesco_20201003_enciclica-fratelli-tutti.html', catalog: false },
  { title: 'Encíclicas de Francisco', author: 'Francisco', category: 'Magistério', url: 'https://www.vatican.va/content/francesco/pt/encyclicals.html', catalog: true },
  { title: 'Padres da Igreja', author: 'Acervo Didasteia', category: 'Patrística', url: 'https://didasteia.com.br/', catalog: true },
  { title: 'Fides et Ratio', author: 'João Paulo II · 1998', category: 'Teologia', url: 'https://www.vatican.va/content/john-paul-ii/pt/encyclicals/documents/hf_jp-ii_enc_14091998_fides-et-ratio.html', catalog: false },
  { title: 'Veritatis Splendor', author: 'João Paulo II · 1993', category: 'Teologia', url: 'https://www.vatican.va/content/john-paul-ii/pt/encyclicals/documents/hf_jp-ii_enc_06081993_veritatis-splendor.html', catalog: false },
  { title: 'Dei Verbum', author: 'Concílio Vaticano II · 1965', category: 'Fundamentos', url: 'https://www.vatican.va/archive/hist_councils/ii_vatican_council/documents/vat-ii_const_19651118_dei-verbum_po.html', catalog: false },
  { title: 'Lumen Gentium', author: 'Concílio Vaticano II · 1964', category: 'Magistério', url: 'https://www.vatican.va/archive/hist_councils/ii_vatican_council/documents/vat-ii_const_19641121_lumen-gentium_po.html', catalog: false },
  { title: 'Sacrosanctum Concilium', author: 'Concílio Vaticano II · 1963', category: 'Liturgia', url: 'https://www.vatican.va/archive/hist_councils/ii_vatican_council/documents/vat-ii_const_19631204_sacrosanctum-concilium_po.html', catalog: false },
  { title: 'Gaudium et Spes', author: 'Concílio Vaticano II · 1965', category: 'Doutrina social', url: 'https://www.vatican.va/archive/hist_councils/ii_vatican_council/documents/vat-ii_const_19651207_gaudium-et-spes_po.html', catalog: false },
  { title: 'Compêndio do Catecismo', author: 'Igreja Católica · 2005', category: 'Fundamentos', url: 'https://www.vatican.va/archive/compendium_ccc/documents/archive_2005_compendium-ccc_po.html', catalog: false },
] as const;

const desiredWorks = [
  'Bíblia de Jerusalém', 'Compêndio do Catecismo', 'Catecismo Romano', 'Código de Direito Canônico',
  'Fides et Ratio', 'Didaquê', 'Carta aos Coríntios (Clemente)', 'Cartas de Inácio de Antioquia',
  'Carta aos Filipenses (Policarpo)', 'Apologias (Justino)', 'Contra as Heresias (Irineu)',
  'Confissões (Agostinho)', 'História Eclesiástica (Eusébio)', 'Suma Teológica',
  'Imitação de Cristo', 'Castelo Interior', 'Noite Escura', 'Exercícios Espirituais',
  'Combate Espiritual', 'Denzinger-Hünermann', 'Missal Romano', 'Liturgia das Horas',
] as const;

const availableTitles = new Set<string>(essentialWorks.map(({ title }) => title));

export const readingWishlist = desiredWorks.filter((title) => !availableTitles.has(title));
