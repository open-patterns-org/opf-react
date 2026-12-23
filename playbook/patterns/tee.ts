import type { OpfDocument } from '@open-patterns/opf';
import document from '../../test/fixtures/tee.opf.json' with { type: 'json' };

/** A synthetic T-shirt: five pieces in three sizes, with seams and topstitches. */
export const tee = document as unknown as OpfDocument;
