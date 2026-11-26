import { React } from "jimu-core";
import CustomIconButton from "./CustomIconButton";
import CustomModal, { type Row } from "./CustomModal";
import { downloadAllAsZip, saveBlob } from "./downloadService";
import { useLocale } from "../../../../shared/hooks";
import "../../index.css";

export type DownloadStatus = {
  phase: "idle" | "running" | "done" | "error";
  done: number;
  total: number;
  message?: string;
};

const IDLE: DownloadStatus = { phase: "idle", done: 0, total: 0 };

const Widget = () => {
  const { useState } = React;
  const [isOpen, setIsOpen] = useState(false);
  const [rows, setRows] = useState<Row[]>([{ index: "", timeline: "" }]);
  const [status, setStatus] = useState<DownloadStatus>(IDLE);
  const { locale } = useLocale();
  const isEl = locale === "el";

  const handleSubmit = async (selectedRows: Row[]) => {
    if (status.phase === "running") return;
    setStatus({ phase: "running", done: 0, total: 0 });
    try {
      const result = await downloadAllAsZip(selectedRows, (p) =>
        setStatus({ phase: "running", done: p.done, total: p.total }),
      );
      saveBlob(result.blob, result.fileName);

      const notes: string[] = [];
      if (result.errors.length) {
        notes.push(
          isEl
            ? `${result.errors.length} αρχεία δεν λήφθηκαν (βλ. errors.txt στο zip).`
            : `${result.errors.length} files could not be downloaded (see errors.txt in the zip).`,
        );
      }
      setStatus((s) => ({
        phase: "done",
        done: s.done,
        total: s.total,
        message: notes.join(" "),
      }));
    } catch (e) {
      setStatus({
        phase: "error",
        done: 0,
        total: 0,
        message: (e as Error).message,
      });
    }
  };

  const handleModal = (open: boolean) => {
    // the modal can't be closed (button, backdrop or Esc) while downloading
    if (!open && status.phase === "running") return;
    setIsOpen(open);
    // clear the selections every time the modal is opened or closed
    setRows([{ index: "", timeline: "" }]);
    if (!open && status.phase !== "running") setStatus(IDLE);
  };

  return (
    <>
      <div className="exbmap-ui">
        <CustomIconButton locale={locale} handleModal={handleModal} />
      </div>
      {isOpen ? (
        <CustomModal
          isOpen={isOpen}
          handleModal={handleModal}
          locale={locale}
          rows={rows}
          setRows={setRows}
          onSubmit={handleSubmit}
          status={status}
        />
      ) : null}
    </>
  );
};

export default Widget;
