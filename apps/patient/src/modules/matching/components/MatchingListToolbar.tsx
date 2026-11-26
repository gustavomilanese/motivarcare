import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { type AppLanguage, type LocalizedText, textByLanguage } from "@therapy/i18n-config";
import { useMobilePortal } from "../../app/hooks/useMobilePortal";
import { IconFlecha } from "../../home/calm/calmIcons";
import {
  filterLabelFor,
  matchingFilterOptions,
  type MatchingApproachFilter
} from "../lib/matchingFilterOptions";
import { specialtyPriorityOptions } from "../lib/specialtyPriority";
import type { SortMode } from "../types";
import { MatchingFullPanel } from "./MatchingFullPanel";

function t(language: AppLanguage, values: LocalizedText): string {
  return textByLanguage(language, values);
}

type PanelKind = "filter" | "sort" | "answers" | null;

/** Barra Ronda 2: Filtrar + Ordenar (+ Tus respuestas en mobile). */
export function MatchingListToolbar(props: {
  language: AppLanguage;
  countLabel: string;
  answers: Record<string, string>;
  approachFilter: MatchingApproachFilter;
  onApproachFilterChange: (value: MatchingApproachFilter) => void;
  sortMode: SortMode;
  onSortModeChange: (value: SortMode) => void;
  prioritySpecialty: string | null;
  onPrioritySpecialtyChange: (value: string | null) => void;
  answersPanel?: ReactNode;
}) {
  const isMobile = useMobilePortal();
  const [open, setOpen] = useState<PanelKind>(null);
  const [sortMenuOpen, setSortMenuOpen] = useState(false);
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);
  const filterWrapRef = useRef<HTMLSpanElement>(null);
  const sortWrapRef = useRef<HTMLSpanElement>(null);
  const filterId = useId();
  const sortId = useId();

  useEffect(() => {
    if (!filterMenuOpen && !sortMenuOpen) return;
    const onPointer = (event: MouseEvent) => {
      const target = event.target as Node;
      if (filterMenuOpen && filterWrapRef.current && !filterWrapRef.current.contains(target)) {
        setFilterMenuOpen(false);
      }
      if (sortMenuOpen && sortWrapRef.current && !sortWrapRef.current.contains(target)) {
        setSortMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointer);
    return () => document.removeEventListener("mousedown", onPointer);
  }, [filterMenuOpen, sortMenuOpen]);

  const filterOptions = matchingFilterOptions(props.language);
  const specialtyOptions = specialtyPriorityOptions(props.answers, props.language);
  const filterLabel = filterLabelFor(props.approachFilter, props.language);
  const sortLabel =
    props.sortMode === "price-asc"
      ? t(props.language, { es: "Precio", en: "Price", pt: "Preço" })
      : props.prioritySpecialty
        ? specialtyOptions.find((item) => item.value === props.prioritySpecialty)?.label ??
          props.prioritySpecialty
        : t(props.language, { es: "Compatibilidad", en: "Compatibility", pt: "Compatibilidade" });

  const filterMenu = (
    <div className="calm-match-menu" role="listbox" aria-labelledby={filterId}>
      <span className="calm-match-menu-tit">
        {t(props.language, {
          es: "Filtrar por tipo y enfoque",
          en: "Filter by type and approach",
          pt: "Filtrar por tipo e abordagem"
        })}
      </span>
      {filterOptions.map((option) => {
        if (option.section === "complement" && option.value === "couple") {
          return (
            <div key={option.value}>
              <span className="calm-match-sep">
                {t(props.language, {
                  es: "Sumá una terapia complementaria",
                  en: "Add a complementary therapy",
                  pt: "Some uma terapia complementar"
                })}
              </span>
              <FilterOptionRow
                selected={props.approachFilter === option.value}
                label={option.label}
                hint={option.hint}
                onSelect={() => {
                  props.onApproachFilterChange(option.value);
                  setFilterMenuOpen(false);
                  setOpen(null);
                }}
              />
            </div>
          );
        }
        if (option.section === "approach" && option.value === "psychodynamic") {
          return (
            <div key={option.value}>
              <span className="calm-match-sep">
                {t(props.language, {
                  es: "¿Querés probar otro enfoque?",
                  en: "Want to try another approach?",
                  pt: "Quer experimentar outra abordagem?"
                })}
              </span>
              <FilterOptionRow
                selected={props.approachFilter === option.value}
                label={option.label}
                hint={option.hint}
                onSelect={() => {
                  props.onApproachFilterChange(option.value);
                  setFilterMenuOpen(false);
                  setOpen(null);
                }}
              />
            </div>
          );
        }
        if (option.section === "approach" && option.value !== "psychodynamic") {
          return (
            <FilterOptionRow
              key={option.value}
              selected={props.approachFilter === option.value}
              label={option.label}
              hint={option.hint}
              onSelect={() => {
                props.onApproachFilterChange(option.value);
                setFilterMenuOpen(false);
                setOpen(null);
              }}
            />
          );
        }
        return (
          <FilterOptionRow
            key={option.value}
            selected={props.approachFilter === option.value}
            label={option.label}
            hint={option.hint}
            onSelect={() => {
              props.onApproachFilterChange(option.value);
              setFilterMenuOpen(false);
              setOpen(null);
            }}
          />
        );
      })}
      <p className="calm-match-nota">
        {t(props.language, {
          es: "Se elige una sola opción. Los terapeutas que no coinciden no se muestran. Para dar prioridad a una especialidad, usá Ordenar por.",
          en: "Pick one option. Non-matching therapists are hidden. To prioritize a specialty, use Sort by.",
          pt: "Escolha uma opção. Terapeutas que não coincidem não aparecem. Para priorizar uma especialidade, use Ordenar por."
        })}
      </p>
    </div>
  );

  const sortMenu = (
    <div className="calm-match-menu" role="listbox" aria-labelledby={sortId}>
      <span className="calm-match-menu-tit">
        {t(props.language, {
          es: "Ordenar por compatibilidad",
          en: "Sort by compatibility",
          pt: "Ordenar por compatibilidade"
        })}
      </span>
      <FilterOptionRow
        selected={props.sortMode === "match" && !props.prioritySpecialty}
        label={t(props.language, {
          es: "Según todas tus respuestas",
          en: "Based on all your answers",
          pt: "Segundo todas as suas respostas"
        })}
        hint={t(props.language, {
          es: "Tiene en cuenta todo lo que nos contaste",
          en: "Takes into account everything you shared",
          pt: "Leva em conta tudo o que você nos contou"
        })}
        onSelect={() => {
          props.onSortModeChange("match");
          props.onPrioritySpecialtyChange(null);
          setSortMenuOpen(false);
          setOpen(null);
        }}
      />
      {specialtyOptions.some((item) => item.fromIntake) ? (
        <span className="calm-match-sep">
          {t(props.language, {
            es: "Dando prioridad a una especialidad · de tus respuestas",
            en: "Prioritizing a specialty · from your answers",
            pt: "Priorizando uma especialidade · das suas respostas"
          })}
        </span>
      ) : null}
      {specialtyOptions
        .filter((item) => item.fromIntake)
        .map((item) => (
          <FilterOptionRow
            key={item.value}
            selected={props.sortMode === "match" && props.prioritySpecialty === item.value}
            label={item.label}
            onSelect={() => {
              props.onSortModeChange("match");
              props.onPrioritySpecialtyChange(item.value);
              setSortMenuOpen(false);
              setOpen(null);
            }}
          />
        ))}
      <span className="calm-match-sep">
        {t(props.language, {
          es: "Otras especialidades",
          en: "Other specialties",
          pt: "Outras especialidades"
        })}
      </span>
      {specialtyOptions
        .filter((item) => !item.fromIntake)
        .map((item) => (
          <FilterOptionRow
            key={item.value}
            selected={props.sortMode === "match" && props.prioritySpecialty === item.value}
            label={item.label}
            onSelect={() => {
              props.onSortModeChange("match");
              props.onPrioritySpecialtyChange(item.value);
              setSortMenuOpen(false);
              setOpen(null);
            }}
          />
        ))}
      <p className="calm-match-nota">
        {t(props.language, {
          es: "No es un filtro: los terapeutas de esa especialidad aparecen primero y los demás siguen en la lista. Al ordenar por precio, no se tiene en cuenta.",
          en: "Not a filter: therapists in that specialty appear first; the rest stay below. Price sort ignores this.",
          pt: "Não é filtro: terapeutas dessa especialidade aparecem primeiro; os demais seguem. Ao ordenar por preço, isso não conta."
        })}
      </p>
    </div>
  );

  return (
    <>
      <div className="calm-match-toolbar">
        <div className="calm-match-barra">
          <span className="calm-match-filtro-wrap" ref={filterWrapRef}>
            <button
              id={filterId}
              type="button"
              className="calm-match-filtro"
              aria-expanded={isMobile ? open === "filter" : filterMenuOpen}
              onClick={() => {
                if (isMobile) setOpen(open === "filter" ? null : "filter");
                else setFilterMenuOpen((value) => !value);
              }}
            >
              {t(props.language, { es: "Filtrar:", en: "Filter:", pt: "Filtrar:" })}{" "}
              <b>{filterLabel}</b>
              <IconFlecha size={14} />
            </button>
            {!isMobile && filterMenuOpen ? filterMenu : null}
          </span>

          {isMobile && props.answersPanel ? (
            <button type="button" className="calm-match-respuestas" onClick={() => setOpen("answers")}>
              {t(props.language, { es: "Tus respuestas", en: "Your answers", pt: "Suas respostas" })}
            </button>
          ) : null}

          <span className="calm-match-orden-wrap" ref={sortWrapRef}>
            <span className="calm-match-et-orden">
              {t(props.language, { es: "Ordenar por", en: "Sort by", pt: "Ordenar por" })}
            </span>
            <span className="calm-match-el-orden">
              <button
                id={sortId}
                type="button"
                className={`calm-match-orden-pill${props.sortMode === "match" ? " is-on" : ""}`}
                aria-expanded={isMobile ? open === "sort" : sortMenuOpen}
                onClick={() => {
                  if (props.sortMode !== "match") {
                    props.onSortModeChange("match");
                  }
                  if (isMobile) setOpen(open === "sort" ? null : "sort");
                  else setSortMenuOpen((value) => !value);
                }}
              >
                {props.sortMode === "match" ? sortLabel : t(props.language, { es: "Compatibilidad", en: "Compatibility", pt: "Compatibilidade" })}
                <IconFlecha size={14} />
              </button>
              <button
                type="button"
                className={`calm-match-orden-pill${props.sortMode === "price-asc" ? " is-on" : ""}`}
                onClick={() => {
                  props.onSortModeChange("price-asc");
                  props.onPrioritySpecialtyChange(null);
                  setSortMenuOpen(false);
                  setOpen(null);
                }}
              >
                {t(props.language, { es: "Precio", en: "Price", pt: "Preço" })}
              </button>
            </span>
            {!isMobile && sortMenuOpen ? sortMenu : null}
          </span>
        </div>
        {props.countLabel ? <p className="calm-match-cuenta">{props.countLabel}</p> : null}
      </div>

      {isMobile && open === "filter" ? (
        <MatchingFullPanel
          title={t(props.language, {
            es: "Filtrar por tipo y enfoque",
            en: "Filter by type and approach",
            pt: "Filtrar por tipo e abordagem"
          })}
          onClose={() => setOpen(null)}
          footer={
            <button type="button" className="calm-btn calm-btn--yellow calm-btn--large" onClick={() => setOpen(null)}>
              {t(props.language, { es: "Ver terapeutas", en: "See therapists", pt: "Ver terapeutas" })}
            </button>
          }
        >
          {filterMenu}
        </MatchingFullPanel>
      ) : null}

      {isMobile && open === "sort" ? (
        <MatchingFullPanel
          title={t(props.language, {
            es: "Ordenar por compatibilidad",
            en: "Sort by compatibility",
            pt: "Ordenar por compatibilidade"
          })}
          onClose={() => setOpen(null)}
          footer={
            <button type="button" className="calm-btn calm-btn--yellow calm-btn--large" onClick={() => setOpen(null)}>
              {t(props.language, { es: "Listo", en: "Done", pt: "Pronto" })}
            </button>
          }
        >
          {sortMenu}
        </MatchingFullPanel>
      ) : null}

      {isMobile && open === "answers" && props.answersPanel ? (
        <MatchingFullPanel
          title={t(props.language, {
            es: "Lo que nos contaste",
            en: "What you told us",
            pt: "O que você nos contou"
          })}
          onClose={() => setOpen(null)}
        >
          {props.answersPanel}
        </MatchingFullPanel>
      ) : null}
    </>
  );
}

function FilterOptionRow(props: {
  selected: boolean;
  label: string;
  hint?: string;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="option"
      aria-selected={props.selected}
      className={`calm-match-op${props.selected ? " is-on" : ""}`}
      onClick={props.onSelect}
    >
      <i className="calm-match-radio" aria-hidden="true" />
      <span>
        <b>{props.label}</b>
        {props.hint ? <small>{props.hint}</small> : null}
      </span>
    </button>
  );
}
