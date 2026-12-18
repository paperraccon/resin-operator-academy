// Reference profiles for the IBC sorting training mode.
// Values are literature/supplier examples, NOT plant specifications.
// Every measured value carries its test concentration and temperature where available.
// Unknown or grade-dependent values intentionally remain null.

export const rawMaterials = [
  {
    id: 'phenol', name: 'Фенол', formula: 'C6H5OH', cas: '108-95-2',
    grade: 'Чистый расплавленный фенол; жидкое состояние в учебной модели',
    properties: {
      density: { value: 1.05, unit: 'г/см³', condition: '50 °C, расплав' },
      ph: { min: 4, max: 5, condition: '10 г/л в воде, 20 °C' },
      viscosity: { value: 3.437, unit: 'мПа·с', condition: '50 °C, динамическая' }, color: 'Прозрачная бесцветная жидкость в расплавленном состоянии',
      odor: 'Характерный резкий запах; не использовать для распознавания'
    },
    notes: 'Профиль именно расплавленного чистого фенола. Для справки: температура плавления около 40,9 °C; плотность 1,05 г/см³ и динамическая вязкость 3,437 мПа·с приведены при 50 °C. В игре он обозначен как горячий расплав; эти числа не являются уставками подогрева или перекачки.',
    source: ['https://www.borealisgroup.com/storage/Datasheets/PHENOL-MSDS-REG_EU-EN-V19-SDS-EUR-5110-10070092.pdf', 'https://www.shell.com/content/dam/shell/assets/en/business-functions/catalysts-technologies/documents/chemicals/chs-phenol-rev-13.pdf'],
    status: 'reference'
  },
  {
    id: 'formalin', name: 'Формалин', formula: 'CH2O in water', cas: '50-00-0',
    grade: 'Раствор формальдегида 54%; стабилизатор зависит от марки',
    properties: {
      density: { min: 1.15, max: 1.16, unit: 'г/см³', condition: '20 °C, ориентир для раствора 54%; зависит от стабилизатора' },
      ph: { min: 2.5, max: 3.5, condition: 'водный раствор формальдегида; типичный диапазон' },
      viscosity: null, color: 'Бесцветная жидкость',
      odor: 'Характерный резкий запах; не использовать для распознавания'
    },
    notes: 'Исправлено на 54%. Плотность дана ориентировочно по справочным данным для растворов 48–55% и зависит от содержания метанола/другого стабилизатора. pH — типичный диапазон промышленных растворов формальдегида, не спецификация конкретной партии. Вязкость оставлена незаполненной до получения паспорта точной марки.',
    source: ['https://onlinelibrary.wiley.com/doi/10.1002/14356007.a11_619.pub2'],
    status: 'reference'
  },
  {
    id: 'dea', name: 'ДЭА (диэтаноламин)', formula: 'C4H11NO2', cas: '111-42-2',
    grade: 'ДЭА чистый (ориентир ≥99%); в IBC — расплав/подогретый продукт',
    properties: {
      density: { value: 1.095, unit: 'г/см³', condition: '20 °C' },
      ph: { min: 11, max: 12, condition: '105 г/л в воде, 25 °C' },
      viscosity: { value: 390.9, unit: 'мПа·с', condition: '30 °C, динамическая' },
      color: 'Бесцветная или слегка окрашенная жидкость/твёрдое вещество около температуры плавления',
      odor: 'Слабый аммиачный; не использовать для распознавания'
    },
    notes: 'Чистый ДЭА плавится примерно при 27 °C и при 20 °C может быть твёрдым. В IBC для этой игровой карточки задан расплавленный/подогретый продукт. Динамическая вязкость около 390,9 мПа·с при 30 °C; это справочная характеристика, не режим насоса.',
    source: ['https://www.carlroth.com/medias/SDB-0332-GB-EN.pdf', 'https://www.univarsolutions.com/diethanolamine-99-3220000'],
    status: 'reference'
  },
  {
    id: 'naoh', name: 'NaOH (гидроксид натрия)', formula: 'NaOH', cas: '1310-73-2',
    grade: 'Водный раствор гидроксида натрия 46%',
    properties: {
      density: { value: 1.48, unit: 'г/см³', condition: '20 °C, раствор 46%' },
      ph: { value: 14, condition: 'водный раствор, 20 °C' },
      viscosity: { value: 60, unit: 'мПа·с', condition: '20 °C, ориентир; интерполяция между 45% и 50%' }, color: 'Бесцветная жидкость',
      odor: 'Без запаха; не использовать для распознавания'
    },
    notes: 'Профиль исправлен на 46%. Плотность 1,48 г/см³ соответствует опубликованной справочной таблице для раствора 46%. Вязкость около 60 мПа·с — оценка интерполяцией между данными 45% и 50% растворов при 20 °C; для производственной точности нужен паспорт поставщика.',
    source: ['https://www.nhmrc.gov.au/file/23609/download', 'https://solutions.covestro.com/fr/products/caustic/caustic-soda-50_000000000005452627'],
    status: 'reference'
  },
  {
    id: 'tea', name: 'ТЭА (триэтаноламин)', formula: 'C6H15NO3', cas: '102-71-6',
    grade: 'Триэтаноламин; чистый продукт',
    properties: {
      density: { value: 1.12, unit: 'г/см³', condition: '20 °C' },
      ph: { value: 10.5, condition: '20 г/л в воде, 20 °C' },
      viscosity: null, color: 'Бесцветная или светло-жёлтая вязкая жидкость/твёрдое вещество около температуры плавления',
      odor: 'Слабый аминный; не использовать для распознавания'
    },
    notes: 'Не смешивать эти данные с раствором ТЭА 85%: у него другие физические свойства.',
    source: ['https://www.dcfinechemicals.com/catalogo/Hojas%20de%20seguridad%20%28EN%29/117271-SDS-EN.pdf', 'https://www.scharlab.com/ph/en/chemicals/pharmacopoeia-products-pharmpur-r-monograph/triethanolamine_pharmpur_r_ph_eur_nf_7682/TR02021000'],
    status: 'reference'
  },
  {
    id: 'wsa-intermediate', name: 'WSA Intermediate', formula: null, cas: null,
    grade: 'Точное химическое наименование/марка не установлены',
    properties: { density: null, ph: null, viscosity: null, color: null, odor: null },
    notes: 'WSA — широкое обозначение добавок для повышения прочности бумаги во влажном состоянии; intermediate может означать разные промежуточные продукты. Не подменять конкретный продукт случайным WSA/WSR из интернета.',
    source: ['https://app.livv.eu/decisions/LawLex202100000549JBJ'],
    status: 'needs-product-identity'
  },
  {
    id: 'methanol', name: 'Метанол', formula: 'CH3OH', cas: '67-56-1',
    grade: 'Метанол; чистый продукт',
    properties: {
      density: { value: 0.792, unit: 'г/см³', condition: '20 °C' },
      ph: null,
      viscosity: { min: 0.54, max: 0.59, unit: 'мм²/с', condition: '20 °C' },
      color: 'Бесцветная жидкость',
      odor: 'Спиртовой; не использовать для распознавания'
    },
    notes: 'pH для чистого безводного метанола обычно не является корректным идентификационным показателем.',
    source: ['https://www.merckmillipore.com/DE/en/product/Methanol%2CMDA_CHEM-106018'],
    status: 'reference'
  },
  {
    id: 'phosphoric-75', name: 'Фосфорная кислота 75%', formula: 'H3PO4', cas: '7664-38-2',
    grade: 'Водный раствор 75%',
    properties: {
      density: { value: 1.58, unit: 'г/см³', condition: '20 °C' },
      ph: { value: 0.5, comparator: 'меньше', condition: '100 г/л в воде, 20 °C' },
      viscosity: { value: 14.7, unit: 'мм²/с', condition: '25 °C' },
      color: 'Бесцветная жидкость',
      odor: 'Без выраженного запаха; не использовать для распознавания'
    },
    notes: 'Значение pH относится к водному лабораторному раствору, а не к неразбавленной кислоте.',
    source: ['https://www.merckmillipore.com/PG/en/product/mm/100250'],
    status: 'reference'
  },
  {
    id: 'epichlorohydrin', name: 'ЭПХГ (эпихлоргидрин)', formula: 'C3H5ClO', cas: '106-89-8',
    grade: 'Эпихлоргидрин; чистый продукт',
    properties: {
      density: { value: 1.18, unit: 'г/см³', condition: '20 °C' },
      ph: null, viscosity: null,
      color: 'Бесцветная жидкость',
      odor: 'Резкий характерный запах; не использовать для распознавания'
    },
    notes: 'pH не применим к чистому органическому веществу как обычный водный показатель. Вязкость не заполнена без сопоставимого паспорта марки.',
    source: ['https://www.merckmillipore.com/DE/en/product/Epichlorohydrine%2CMDA_CHEM-803296'],
    status: 'reference'
  },
  {
    id: 'mea', name: 'МЭА (моноэтаноламин)', formula: 'C2H7NO', cas: '141-43-5',
    grade: 'Моноэтаноламин; чистый продукт',
    properties: {
      density: { value: 1.015, unit: 'г/см³', condition: '20 °C' },
      ph: { value: 12.1, condition: '100 г/л в воде, 20 °C' },
      viscosity: { value: 20, unit: 'мм²/с', condition: '23 °C' },
      color: 'Бесцветная жидкость',
      odor: 'Аммиачный/аминный; не использовать для распознавания'
    },
    notes: 'Показатель pH приведён для водного раствора 100 г/л.',
    source: ['https://www.merckmillipore.com/DE/en/product/Ethanolamine%2CMDA_CHEM-137044'],
    status: 'reference'
  },
  {
    id: 'phosphanor', name: 'Фосфанор 12,0,5', formula: null, cas: null,
    grade: 'Точная торговая марка и написание требуют подтверждения',
    properties: { density: null, ph: null, viscosity: null, color: null, odor: null },
    notes: 'В открытых источниках не удалось надёжно сопоставить это название с конкретным продуктом. Не путать с PHOSPHANOL — это другое семейство торговых продуктов.',
    source: ['https://pnic.co.th/wp-content/uploads/2018/04/Phosphanol.pdf'],
    status: 'needs-product-identity'
  },
  {
    id: 'sulfuric-98', name: 'Серная кислота 98%', formula: 'H2SO4', cas: '7664-93-9',
    grade: 'Водный раствор 95–98%; справочное значение для 98%',
    properties: {
      density: { value: 1.84, unit: 'г/см³', condition: '20 °C' },
      ph: { value: 0.3, condition: '49 г/л в воде, 25 °C' },
      viscosity: null, color: 'Бесцветная маслянистая жидкость',
      odor: 'Практически без запаха; не использовать для распознавания'
    },
    notes: 'pH указан для разбавленной пробы, не для концентрата.',
    source: ['https://www.merckmillipore.com/INTL/en/product/Sulfuric-acid-95-980-0%2CMDA_CHEM-100713'],
    status: 'reference'
  },
  {
    id: 'peg400', name: 'ПЭГ-400', formula: 'H(OCH2CH2)nOH', cas: '25322-68-3',
    grade: 'Полиэтиленгликоль средней молекулярной массы около 400',
    properties: {
      density: { min: 1.11, max: 1.14, unit: 'г/см³', condition: '20 °C' },
      ph: { min: 4.5, max: 7.0, condition: '5% в воде, 25 °C' },
      viscosity: { min: 112, max: 124, unit: 'мПа·с', condition: '20 °C' },
      color: 'Прозрачная бесцветная вязкая жидкость',
      odor: 'Практически без запаха; не использовать для распознавания'
    },
    notes: 'Диапазоны зависят от спецификации и метода измерения.',
    source: ['https://www.merckmillipore.com/INTERSHOP/web/WFS/Merck-DE-Site/de_DE/-/EUR/ShowDocument-File?Country=GB&DocumentId=null&DocumentType=COA&Language=EN&ProductBatchNo=&ProductSKU=MDA_CHEM-8170030000'],
    status: 'reference'
  },
  {
    id: 'bdg', name: 'БДГ (бутилдигликоль)', formula: 'C8H18O3', cas: '112-34-5',
    grade: 'Диэтиленгликоль-монобутиловый эфир; чистота не ниже 98%',
    properties: {
      density: { min: 0.953, max: 0.954, unit: 'г/см³', condition: '20 °C' },
      ph: { value: 7, condition: 'в воде, 20 °C' },
      viscosity: { value: 6.1, unit: 'мм²/с', condition: '20 °C' },
      color: 'Бесцветная жидкость',
      odor: 'Слабый эфирный; не использовать для распознавания'
    },
    notes: 'БДГ трактуется как бутилдигликоль (DEGBE). Если на предприятии под БДГ понимают иной продукт, профиль надо заменить.',
    source: ['https://www.merckmillipore.com/DE/de/product/Diethylene-glycol-monobutyl-ether%2CMDA_CHEM-803129', 'https://www.merckmillipore.com/BA/en/product/aldrich/32250'],
    status: 'reference'
  },
  {
    id: 'doss70', name: 'ДОСС 70', formula: null, cas: '577-11-7',
    grade: 'Предварительный профиль DOSS 70 PG; конкретная марка не подтверждена',
    properties: {
      density: { min: 1.05, max: 1.15, unit: 'г/мл', condition: '25 °C' },
      ph: { min: 5, max: 7, condition: '1% в деионизированной воде' },
      viscosity: { min: 100, max: 500, unit: 'мПа·с', condition: '20 °C' },
      color: 'Прозрачная бесцветная или светло-жёлтая жидкость',
      odor: null
    },
    notes: 'DOSS 70 выпускается в разных растворительных системах и с разными спецификациями. Эти диапазоны относятся к одному варианту DOSS 70 PG и не должны считаться универсальными.',
    source: ['https://mpfs.io/assets/everchem/2023/05/DOSS-70PG_TDS.pdf', 'https://media.knowde.com/image/upload/v1675771195/production/Collateral/411666/T-DetDOSS70PG-TechnicalDataSheet.pdf'],
    status: 'provisional-grade'
  },
  {
    id: 'kas32', name: 'КАС 32', formula: 'Urea + ammonium nitrate + water', cas: null,
    grade: 'Раствор карбамида и аммиачной селитры, марка КАС-32',
    properties: {
      density: { min: 1.305, max: 1.325, unit: 'г/см³', condition: '20 °C' },
      ph: { min: 6.5, max: 7.5, condition: 'по спецификации КАС' },
      viscosity: { value: 5.26, unit: 'мПа·с', condition: '20 °C' },
      color: 'Бесцветная или коричневатая жидкость',
      odor: null
    },
    notes: 'Данные взяты из паспорта безопасности/спецификации KAS-32. Не путать с КАС-28 и КАС-30.',
    source: ['https://www.achema.lt/wp-content/uploads/2022/12/2024.02.29-KAS-SDL_pub.pdf', 'https://cdn.achemosgrupe.lt/media/media/00/85/ee/1743064929/KAS-32%20specifikacija.pdf'],
    status: 'reference'
  }
];

export const rawMaterialById = Object.fromEntries(rawMaterials.map(item => [item.id, item]));
export const rawMaterialSourceStatus = {
  reference: 'Справочный профиль по открытому источнику; не паспорт конкретной партии',
  'provisional-grade': 'Данные одного производителя/варианта; марку необходимо подтвердить',
  'needs-product-identity': 'Точное вещество/торговая марка не установлены; не использовать для зачёта'
};
