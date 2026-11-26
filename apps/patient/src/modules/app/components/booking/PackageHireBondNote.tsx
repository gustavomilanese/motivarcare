import { replaceTemplate, textByLanguage, type AppLanguage, type LocalizedText } from "@therapy/i18n-config";

function t(language: AppLanguage, values: LocalizedText): string {
  return textByLanguage(language, values);
}

/** Nota de vínculo: el paquete solo vale con ese profesional. */
export function PackageHireBondNote(props: {
  language: AppLanguage;
  givenName: string;
  compact?: boolean;
}) {
  const name = props.givenName.trim() || t(props.language, {
    es: "tu terapeuta",
    en: "your therapist",
    pt: "seu terapeuta"
  });

  const message = props.compact
    ? replaceTemplate(
        t(props.language, {
          es: "Un paquete se usa solo con {name}. Para empezar, te recomendamos el encuentro inicial.",
          en: "A package is only used with {name}. To start, we recommend the initial meeting.",
          pt: "Um pacote se usa só com {name}. Para começar, recomendamos o encontro inicial."
        }),
        { name }
      )
    : replaceTemplate(
        t(props.language, {
          es: "Lo que pagues por un paquete se usa solo con {name}: no se puede pasar a otro terapeuta. Por eso, para empezar, te recomendamos el encuentro inicial.",
          en: "What you pay for a package is only used with {name}: it can’t be moved to another therapist. That’s why we recommend starting with the initial meeting.",
          pt: "O que você pagar por um pacote se usa só com {name}: não pode passar para outro terapeuta. Por isso, para começar, recomendamos o encontro inicial."
        }),
        { name }
      );

  return (
    <p className="package-hire-nota">
      <i aria-hidden="true">i</i>
      <span>{message}</span>
    </p>
  );
}
