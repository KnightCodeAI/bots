import { describe } from "vitest";
import {
	memoryObjectStorage,
	objectStorageConformance,
	testS3ObjectStorage,
	testS3Url,
} from "../src/testing/object-storage.ts";

describe("the in-memory object store", () => {
	objectStorageConformance(memoryObjectStorage);
});

describe.skipIf(!testS3Url)("the S3 object store", () => {
	objectStorageConformance(testS3ObjectStorage);
});
