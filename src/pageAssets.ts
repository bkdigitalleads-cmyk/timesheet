/**
 * The PDF timesheet's font bytes from the app bundle (expo-asset), loaded
 * once, and what is built on them: the measurer, the pages, and the
 * finished PDF.
 */
import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';
import type { FontKey, Page, Paper } from './pdf/layout';
import { layoutSheet } from './pdf/layout';
import type { Sheet } from './sheet';
import { FontBytes, makeMeasure } from './pdf/fonts';
import type { Measure } from './pdf/layout';
import { writePdf } from './pdf/pdf';

const MODULES: Record<FontKey, number> = {
  regular: require('../assets/fonts/DMMonoPlainZero-Regular.ttf'),
  medium: require('../assets/fonts/DMMonoPlainZero-Medium.ttf'),
};

export interface PageKit {
  bytes: FontBytes;
  measure: Measure;
}

let loading: Promise<PageKit> | null = null;

async function load(): Promise<PageKit> {
  const bytes = {} as FontBytes;
  for (const k of Object.keys(MODULES) as FontKey[]) {
    const asset = Asset.fromModule(MODULES[k]);
    await asset.downloadAsync();
    bytes[k] = await new File(asset.localUri ?? asset.uri).bytes();
  }
  return { bytes, measure: makeMeasure(bytes) };
}

/** Fonts for laying out and writing the PDF timesheet, loaded on first use. */
export function pageKit(): Promise<PageKit> {
  if (!loading) {
    loading = load().catch((e) => {
      loading = null;
      throw e;
    });
  }
  return loading;
}

export function sheetPages(kit: PageKit, sheet: Sheet, paper: Paper): Page[] {
  return layoutSheet(kit.measure, sheet, paper);
}

/** The PDF's title is the person's own: "Timesheet, Cafe, Dec 6, 2026". */
export function sheetPdf(kit: PageKit, pages: Page[], title: string): Promise<Uint8Array> {
  return writePdf(pages, kit.bytes, { title, subject: 'Timesheet' });
}
