/*
 * Said on the form when the location's open findings could not be read (and no
 * earlier copy of them is held on the device). An empty list is then not "no
 * open findings": the form would ask for a second finding on a question that
 * already has one and would not ask for the photo of today's state on it
 * (answerPhoto.ts). What is wrong, what it means, what to do.
 */
export const FINDINGS_READ_FAILED_TEXT =
  "Bu lokasyonun açık bulguları okunamadı. Sorulardaki açık bulgu uyarıları eksik olabilir; açık bulgusu olan bir soruda fotoğraf zorunluluğu da bu yüzden görünmeyebilir. Bağlantınızı kontrol edip bulgular panelindeki \"Yenile\"ye basın; okunana kadar kaydetmemeniz önerilir.";
