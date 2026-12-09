# 0147. Large files are uploaded in sealed parts

- Status: accepted
- Code: `packages/core/src/files/uploads.ts` (`startUpload`, `putUploadPart`, `finishUpload`, `sweepUploads`)

## Context

One request used to carry the whole file as base64, so a file over about 75 MB could not be sent and a dropped
connection lost all of it.

## Decision

The client starts an upload with the size, sends numbered 8 MB parts (a resent part replaces the old one) and finishes
it. Each part is sealed with the account's key as it arrives and kept under the account's files folder, so deleting the
account removes it. An upload not finished within a day is swept when the account next starts one; its id carries the
start time, so the sweep needs no reads.

## Consequences

Files up to 200 MB upload and retry per part. Parts kept outside the account's prefix would be orphaned on account
deletion.
