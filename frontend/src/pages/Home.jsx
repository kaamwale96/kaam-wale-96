import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { DEFAULT_TOWN } from "../config";
import { t } from "../i18n";

export default function Home() {
    const [cats, setCats] = useState(null);
    const [failed, setFailed] = useState(false);

    const load = () => {
        setFailed(false);
        setCats(null);
        api(`/categories?live=1&town=${DEFAULT_TOWN}`)
            .then(setCats)
            .catch(() => setFailed(true));
    };

    useEffect(load, []);

    // categories ko group ke hisaab se baanto
    const groups = [];
    (cats || []).forEach((c) => {
        let g = groups.find((x) => x.slug === c.group.slug);
        if (!g) groups.push((g = { slug: c.group.slug, name: c.group.name_hi, items: [] }));
        g.items.push(c);
    });

    return (
        <>
            <h1 className="title">{t("pickWork")}</h1>

            {failed && (
                <div className="msg">
                    <p>{t("error")}</p>
                    <button className="btn" onClick={load}>{t("retry")}</button>
                </div>
            )}
            {!cats && !failed && <p className="msg">{t("loading")}</p>}
            {cats && cats.length === 0 && <p className="msg">{t("empty")}</p>}

            {groups.map((g) => (
                <section key={g.slug}>
                    <h2 className="group">{g.name}</h2>
                    <div className="grid">
                        {g.items.map((c) => (
                            <Link key={c.slug} to={`/kaam/${c.slug}`} className="cat">
                                <span className="icon">{c.icon}</span>
                                <span>{c.name_hi}</span>
                            </Link>
                        ))}
                    </div>
                </section>
            ))}

            <p className="note">{t("freeLine")}</p>

            <Link className="join" to="/join">{t("joinCta")}</Link>
            
        </>
    );
}