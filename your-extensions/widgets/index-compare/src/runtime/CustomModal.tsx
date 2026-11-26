import React from "react";
import {
  Modal,
  ModalBody,
  Button,
  Icon,
  Dropdown,
  DropdownButton,
  DropdownMenu,
  DropdownItem,
} from "jimu-ui";
import { CloseButton } from "../../../../shared/components/CloseButton";
import indexes from "../../../rasters-menu/src/runtime/filters/indexes";
import timelines from "../../../rasters-menu/src/runtime/filters/timeline";

const MAX_ROWS = 3;
const CALCITE =
  "https://raw.githubusercontent.com/Esri/calcite-ui-icons/master/icons";

export type Row = { index: string; timeline: string };

const labelOf = (item, locale) => (locale === "el" ? item.label : item.labelEn);

const FilterDropdown = ({ items, value, onSelect, locale, ariaLabel }) => {
  const selected = items.find((it) => it.value === value);
  const buttonText = selected
    ? labelOf(selected, locale)
    : locale === "el"
      ? "Επιλέξτε..."
      : "Select...";
  return (
    <Dropdown
      className="index-compare-dropdown"
      menuItemCheckMode="single"
      activeIcon
      direction="down"
      menuRole="menu"
      size="default"
      trigger="click"
    >
      <DropdownButton
        arrow
        size="default"
        type="default"
        title={buttonText}
        aria-label={ariaLabel}
        className="index-compare-dropdown-btn"
      >
        <span
          className={
            "index-compare-dropdown-text" +
            (selected ? "" : " index-compare-dropdown-placeholder")
          }
        >
          {buttonText}
        </span>
      </DropdownButton>
      <DropdownMenu className="index-compare-dropdown-menu">
        {items.map((item) => (
          <DropdownItem
            key={item.id}
            active={!!selected && item.value === selected.value}
            style={{ whiteSpace: "pre-wrap" }}
            onClick={() => onSelect(item.value)}
          >
            {labelOf(item, locale)}
          </DropdownItem>
        ))}
      </DropdownMenu>
    </Dropdown>
  );
};

const CustomModal = ({
  isOpen,
  handleModal,
  locale,
  rows,
  setRows,
  onSubmit,
  status,
}) => {
  const isEl = locale === "el";
  const isRunning = status?.phase === "running";

  // the same index + time period combination picked more than once
  const completeRows = rows.filter((r) => r.index && r.timeline);
  const hasDuplicates =
    new Set(completeRows.map((r) => `${r.index}|${r.timeline}`)).size !==
    completeRows.length;
  const hasIncomplete = completeRows.length !== rows.length;

  const updateRow = (i: number, key: keyof Row, value: string) =>
    setRows(rows.map((r, idx) => (idx === i ? { ...r, [key]: value } : r)));

  const addRow = () => {
    if (rows.length >= MAX_ROWS) return;
    setRows([...rows, { index: "", timeline: "" }]);
  };

  const removeRow = (i: number) => {
    if (rows.length <= 1) return;
    setRows(rows.filter((_, idx) => idx !== i));
  };

  return (
    <Modal
      isOpen={isOpen}
      centered={true}
      className="index-compare-modal-dialog"
      onClose={() => handleModal(false)}
      size="xl"
    >
      <ModalBody>
        <CloseButton handleClick={handleModal} disabled={isRunning} />
        <div className="index-compare-modal">
          <h5 className="index-compare-title">
            {isEl
              ? "Επιλογή δείκτη και χρονικής περιόδου"
              : "Select index and time period"}
          </h5>
          <p className="index-compare-description">
            {isEl
              ? "Επιλέξτε τον δείκτη και την περίοδο που επιθυμείτε ώστε να προχωρήσετε σε λήψη των αντίστοιχων αρχείων δεικτών σε μορφή GeoTIFF και των μεταδεδομένων τους."
              : "Select the index and the time period you wish, in order to proceed to downloading the corresponding index files in GeoTIFF format and their metadata."}
          </p>
          <div className="index-compare-labels">
            <span>{isEl ? "Δείκτης" : "Index"}</span>
            <span>{isEl ? "Χρονική Περίοδος" : "Time Period"}</span>
            <span className="index-compare-actions-spacer" />
          </div>
          {rows.map((row, i) => (
            <div className="index-compare-row" key={i}>
              <FilterDropdown
                items={indexes}
                value={row.index}
                locale={locale}
                ariaLabel={isEl ? "Δείκτης" : "Index"}
                onSelect={(v) => updateRow(i, "index", v)}
              />
              <FilterDropdown
                items={timelines}
                value={row.timeline}
                locale={locale}
                ariaLabel={isEl ? "Χρονική Περίοδος" : "Time Period"}
                onSelect={(v) => updateRow(i, "timeline", v)}
              />
              <div className="index-compare-actions">
                <Button
                  icon
                  size="sm"
                  className="index-compare-action-btn"
                  type="default"
                  disabled={rows.length <= 1}
                  title={isEl ? "Αφαίρεση δείκτη" : "Remove index"}
                  aria-label={isEl ? "Αφαίρεση δείκτη" : "Remove index"}
                  onClick={() => removeRow(i)}
                >
                  <Icon icon={`${CALCITE}/minus-32.svg`} size={16} />
                </Button>
                {i === rows.length - 1 ? (
                  <Button
                    icon
                    size="sm"
                    className="index-compare-action-btn"
                    type="default"
                    disabled={rows.length >= MAX_ROWS}
                    title={isEl ? "Προσθήκη δείκτη" : "Add index"}
                    aria-label={isEl ? "Προσθήκη δείκτη" : "Add index"}
                    onClick={addRow}
                  >
                    <Icon icon={`${CALCITE}/plus-32.svg`} size={16} />
                  </Button>
                ) : (
                  <span className="index-compare-actions-spacer-btn" />
                )}
              </div>
            </div>
          ))}
          {hasDuplicates ? (
            <div className="index-compare-warning" role="alert">
              <Icon icon={`${CALCITE}/exclamation-mark-triangle-32.svg`} size={18} />
              <span>
                {isEl
                  ? "Έχετε επιλέξει τον ίδιο συνδυασμό δείκτη και χρονικής περιόδου περισσότερες από μία φορές. Παρακαλώ αλλάξτε μία από τις επιλογές."
                  : "You have selected the same combination of index and time period more than once. Please change one of the selections."}
              </span>
            </div>
          ) : null}
          <div className="index-compare-footer">
            <Button
              type="primary"
              disabled={hasDuplicates || hasIncomplete || isRunning}
              onClick={() => onSubmit(rows)}
            >
              {isRunning
                ? isEl
                  ? "Λήψη σε εξέλιξη..."
                  : "Downloading..."
                : isEl
                  ? "Υποβολή"
                  : "Submit"}
            </Button>
          </div>
          {isRunning ? (
            <div className="index-compare-status" role="status">
              {status.total
                ? isEl
                  ? `Προετοιμασία αρχείων ${status.done}/${status.total}. Παρακαλώ περιμένετε...`
                  : `Preparing files ${status.done}/${status.total}. Please wait...`
                : isEl
                  ? "Προετοιμασία..."
                  : "Preparing..."}
            </div>
          ) : null}
          {status?.phase === "done" ? (
            <div className="index-compare-status" role="status">
              {isEl
                ? "Η λήψη ολοκληρώθηκε."
                : "The download is complete."}{" "}
              {status.message}
            </div>
          ) : null}
          {status?.phase === "error" ? (
            <div className="index-compare-warning" role="alert">
              <Icon icon={`${CALCITE}/exclamation-mark-triangle-32.svg`} size={18} />
              <span>
                {isEl ? "Η λήψη απέτυχε: " : "The download failed: "}
                {status.message}
              </span>
            </div>
          ) : null}
        </div>
      </ModalBody>
    </Modal>
  );
};

export default CustomModal;
