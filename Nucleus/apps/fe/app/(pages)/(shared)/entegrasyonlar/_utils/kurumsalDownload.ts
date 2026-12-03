/*
 * The SP metadata file the SSO team imports: its name, and a browser-side
 * download of the XML the server built (nothing is uploaded anywhere).
 */

export function spMetadataFileName(profileId: string): string {
  return `biltim-5s-sp-metadata-${profileId}.xml`;
}

export function downloadXml(fileName: string, xml: string): void {
  const url = URL.createObjectURL(new Blob([xml], { type: "application/xml" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
