let spreadsheetPromise;
let pdfPromise;

export const loadSpreadsheetLibrary = () => {
  if (!spreadsheetPromise) {
    spreadsheetPromise = import("xlsx").catch((error) => {
      spreadsheetPromise = undefined;
      throw error;
    });
  }
  return spreadsheetPromise;
};

export const loadPdfLibraries = () => {
  if (!pdfPromise) {
    pdfPromise = Promise.all([import("jspdf"), import("jspdf-autotable")])
      .then(([jspdfModule, autoTableModule]) => ({
        jsPDF: jspdfModule.default,
        autoTable: autoTableModule.default,
      }))
      .catch((error) => {
        pdfPromise = undefined;
        throw error;
      });
  }
  return pdfPromise;
};
