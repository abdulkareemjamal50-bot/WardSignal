"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ReportSeverity = exports.ReportStatus = void 0;
// Report related constants
var ReportStatus;
(function (ReportStatus) {
    ReportStatus["SUBMITTED"] = "SUBMITTED";
    ReportStatus["ACKNOWLEDGED"] = "ACKNOWLEDGED";
    ReportStatus["INFO_REQUESTED"] = "INFO_REQUESTED";
    ReportStatus["ASSIGNED"] = "ASSIGNED";
    ReportStatus["IN_PROGRESS"] = "IN_PROGRESS";
    ReportStatus["RESOLVED"] = "RESOLVED";
    ReportStatus["CLOSED"] = "CLOSED";
    ReportStatus["REJECTED"] = "REJECTED";
})(ReportStatus || (exports.ReportStatus = ReportStatus = {}));
var ReportSeverity;
(function (ReportSeverity) {
    ReportSeverity["LOW"] = "LOW";
    ReportSeverity["MEDIUM"] = "MEDIUM";
    ReportSeverity["HIGH"] = "HIGH";
    ReportSeverity["CRITICAL"] = "CRITICAL";
})(ReportSeverity || (exports.ReportSeverity = ReportSeverity = {}));
