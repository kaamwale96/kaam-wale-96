import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import { t } from "../i18n";
import WorkerCard from "../components/WorkerCard";

export default function WorkerPage() {
  const { id } = useParams();
  const [w, setW] = useState(null);
  const [missing, setMissing] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api(`/workers/${id}`)
      .then(setW)
      .catch((e) => (e.status === 404 ? setMissing(true) : setFailed(true)));
  }, [id]);

  return (
    <>
      <Link to="/" className="back">{t("back")}</Link>
      {failed && <p className="msg">{t("error")}</p>}
      {missing && <p className="msg">{t("profileNotFound")}</p>}
      {!w && !missing && !failed && <p className="msg">{t("loading")}</p>}
      {w && (
        <>
          <WorkerCard w={w} big />
          <Link className="link2" to={`/help?id=${w._id}&name=${encodeURIComponent(w.name)}`}>{t("mineProfile")}</Link>
        </>
      )}
    </>
  );
}