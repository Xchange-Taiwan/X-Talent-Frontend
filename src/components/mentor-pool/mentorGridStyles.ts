/**
 * 導師池清單與載入骨架共用的版面。卡片寬度跟著欄寬縮放，
 * 上限為單欄 334px、多欄 413px；格線上限剛好放得下 2 欄（846px）或 3 欄（1279px）。
 */
export const MENTOR_GRID_CLASSES =
  'grid w-full grid-cols-1 justify-items-center gap-5 md:max-w-[846px] md:grid-cols-2 xl:max-w-[1279px] xl:grid-cols-3';

export const MENTOR_CARD_WIDTH_CLASSES =
  'w-full max-w-[334px] md:max-w-[413px]';
