/**
 * Blanks the metadata of an MP4 or QuickTime video before it goes to the team gallery: phones write
 * where the video was taken (and the device) into `udta` and `meta` boxes. Each one found in `moov`
 * or in a track becomes a `free` box of the same size, full of zeros, so nothing else in the file
 * moves and the frames' offsets stay right. Players skip `free` boxes.
 *
 * Only `moov` is read into memory (usually a few MB); the rest of the file is reused as it is. A file
 * that is not an MP4/QuickTime, or one this cannot read, comes back unchanged.
 */
export async function stripVideoMetadata(file: File): Promise<File> {
	const moov = await findTopLevelBox(file, "moov");
	if (!moov) return file;
	const bytes = new Uint8Array(await file.slice(moov.start, moov.start + moov.size).arrayBuffer());
	if (!blankMetadata(bytes, { ...moov, start: 0 })) return file;
	return new File(
		[file.slice(0, moov.start), bytes, file.slice(moov.start + moov.size)],
		file.name,
		{
			type: file.type,
			lastModified: file.lastModified,
		},
	);
}

interface Box {
	type: string;
	start: number;
	size: number;
	/** 8, or 16 with a 64-bit size. */
	header: number;
}

/** Boxes holding other boxes where metadata sits: the movie and each of its tracks. */
const CONTAINERS = new Set(["moov", "trak"]);
const METADATA = new Set(["udta", "meta"]);
const BOX_HEADER = 8;
const LARGE_BOX_HEADER = 16;

async function findTopLevelBox(file: File, type: string): Promise<Box | null> {
	let offset = 0;
	while (offset + BOX_HEADER <= file.size) {
		const head = new DataView(await file.slice(offset, offset + LARGE_BOX_HEADER).arrayBuffer());
		const box = readBox(head, 0, head.byteLength, file.size - offset);
		if (!box) return null;
		if (box.type === type) return { ...box, start: offset };
		offset += box.size;
	}
	return null;
}

/**
 * The box at [offset], or null when it does not fit. [readable] is how many bytes [view] holds from
 * [offset]; [remaining] how many the file still has, which a box may not pass.
 */
function readBox(view: DataView, offset: number, readable: number, remaining: number): Box | null {
	if (readable < BOX_HEADER) return null;
	const type = String.fromCharCode(
		view.getUint8(offset + 4),
		view.getUint8(offset + 5),
		view.getUint8(offset + 6),
		view.getUint8(offset + 7),
	);
	let size = view.getUint32(offset);
	let header = BOX_HEADER;
	if (size === 1) {
		if (readable < LARGE_BOX_HEADER) return null;
		size = Number(view.getBigUint64(offset + BOX_HEADER));
		header = LARGE_BOX_HEADER;
	} else if (size === 0) {
		size = remaining;
	}
	if (size < header || size > remaining) return null;
	return { type, start: offset, size, header };
}

/** Blanks the metadata boxes inside [container]; false when its children cannot be read. */
function blankMetadata(bytes: Uint8Array, container: Box): boolean {
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	const end = container.start + container.size;
	let offset = container.start + container.header;
	while (offset < end) {
		const child = readBox(view, offset, end - offset, end - offset);
		if (!child) return false;
		if (METADATA.has(child.type)) {
			bytes.set([0x66, 0x72, 0x65, 0x65], offset + 4); // "free"
			bytes.fill(0, offset + child.header, offset + child.size);
		} else if (CONTAINERS.has(child.type) && !blankMetadata(bytes, child)) {
			return false;
		}
		offset += child.size;
	}
	return true;
}
