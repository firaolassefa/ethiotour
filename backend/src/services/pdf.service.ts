/**
 * PDF export service.
 *
 * Uses pdfmake to generate a formatted itinerary PDF with:
 * - Cover page (destination, dates, budget)
 * - Day-by-day breakdown table
 * - Cost summary
 */

import PdfPrinter from "pdfmake";
import { TDocumentDefinitions, TableCell, ContentText } from "pdfmake/interfaces";
import { prisma } from "../lib/prisma";

// pdfmake requires font descriptors
const fonts = {
  Roboto: {
    normal: "node_modules/pdfmake/build/vfs_fonts.js",
    bold: "node_modules/pdfmake/build/vfs_fonts.js",
    italics: "node_modules/pdfmake/build/vfs_fonts.js",
    bolditalics: "node_modules/pdfmake/build/vfs_fonts.js",
  },
};

// Use pdfmake's built-in VFS fonts
// eslint-disable-next-line @typescript-eslint/no-var-requires
const pdfMake = require("pdfmake/build/pdfmake") as {
  vfs: Record<string, string>;
  createPdf: (docDef: TDocumentDefinitions) => {
    getBuffer: (cb: (buf: Buffer) => void) => void;
  };
};
// eslint-disable-next-line @typescript-eslint/no-var-requires
const pdfFonts = require("pdfmake/build/vfs_fonts") as {
  pdfMake: { vfs: Record<string, string> };
};

pdfMake.vfs = pdfFonts.pdfMake.vfs;

// ─── Types ─────────────────────────────────────────────────────────────────────

interface ItineraryDayData {
  day: number;
  activities: string[];
  accommodation: string;
  estimatedCost: number;
  notes: string;
}

// ─── exportItinerary ──────────────────────────────────────────────────────────

export async function exportItinerary(itineraryId: string): Promise<Buffer> {
  const itinerary = await prisma.itinerary.findUnique({
    where: { id: itineraryId },
    include: { tourist: { select: { name: true } } },
  });

  if (!itinerary) {
    throw Object.assign(new Error("Itinerary not found."), {
      code: "NOT_FOUND",
      status: 404,
    });
  }

  const days = itinerary.days as unknown as ItineraryDayData[];

  // Build day rows
  const dayRows: TableCell[][] = days.map((day) => [
    { text: `Day ${day.day}`, bold: true } as ContentText,
    { text: day.activities.join(", ") } as ContentText,
    { text: day.accommodation } as ContentText,
    { text: `$${day.estimatedCost.toFixed(2)}` } as ContentText,
    { text: day.notes } as ContentText,
  ]);

  const docDefinition: TDocumentDefinitions = {
    content: [
      // Cover page
      {
        text: "Travel Itinerary",
        style: "header",
        alignment: "center",
        margin: [0, 0, 0, 10],
      },
      {
        text: itinerary.destination,
        style: "subheader",
        alignment: "center",
        margin: [0, 0, 0, 5],
      },
      {
        text: `Traveler: ${itinerary.tourist.name}`,
        alignment: "center",
        margin: [0, 0, 0, 5],
      },
      {
        text: `Start Date: ${new Date(itinerary.startDate).toLocaleDateString()}`,
        alignment: "center",
        margin: [0, 0, 0, 5],
      },
      {
        text: `Duration: ${itinerary.durationDays} days`,
        alignment: "center",
        margin: [0, 0, 0, 5],
      },
      {
        text: `Budget: $${itinerary.budget.toFixed(2)}`,
        alignment: "center",
        margin: [0, 0, 0, 20],
      },

      // Day-by-day table
      { text: "Day-by-Day Plan", style: "subheader", margin: [0, 10, 0, 5] },
      {
        table: {
          headerRows: 1,
          widths: ["auto", "*", "*", "auto", "*"],
          body: [
            [
              { text: "Day", bold: true, fillColor: "#4CAF50", color: "white" },
              { text: "Activities", bold: true, fillColor: "#4CAF50", color: "white" },
              { text: "Accommodation", bold: true, fillColor: "#4CAF50", color: "white" },
              { text: "Est. Cost", bold: true, fillColor: "#4CAF50", color: "white" },
              { text: "Notes", bold: true, fillColor: "#4CAF50", color: "white" },
            ],
            ...dayRows,
          ],
        },
        margin: [0, 0, 0, 20],
      },

      // Cost summary
      { text: "Cost Summary", style: "subheader", margin: [0, 10, 0, 5] },
      {
        table: {
          widths: ["*", "auto"],
          body: [
            [
              { text: "Total Estimated Cost", bold: true },
              { text: `$${itinerary.totalEstimatedCost.toFixed(2)}`, bold: true },
            ],
            [
              { text: "Budget" },
              { text: `$${itinerary.budget.toFixed(2)}` },
            ],
            [
              {
                text:
                  itinerary.totalEstimatedCost <= itinerary.budget
                    ? "✓ Within Budget"
                    : "⚠ Exceeds Budget",
                color:
                  itinerary.totalEstimatedCost <= itinerary.budget ? "green" : "red",
              },
              { text: "" },
            ],
          ],
        },
      },
    ],
    styles: {
      header: { fontSize: 24, bold: true, color: "#2C3E50" },
      subheader: { fontSize: 16, bold: true, color: "#27AE60" },
    },
    defaultStyle: { fontSize: 10 },
  };

  return new Promise<Buffer>((resolve, reject) => {
    try {
      pdfMake.createPdf(docDefinition).getBuffer((buffer: Buffer) => {
        resolve(buffer);
      });
    } catch (err) {
      reject(err);
    }
  });
}
