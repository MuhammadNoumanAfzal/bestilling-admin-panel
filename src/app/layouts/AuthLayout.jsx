import { useTranslation } from "react-i18next";
export default function AuthLayout({ children, allowScroll = false }) {
  const { t } = useTranslation();
  return (
    <main
      className={[
        "h-dvh overflow-y-auto",
        "bg-[#f4eee7]",
      ].join(" ")}
    >
      <section
        className={[
          "relative flex justify-center px-4",
          allowScroll
            ? "min-h-full items-start overflow-y-auto py-8 hide-scrollbar"
            : "min-h-full items-center py-4 sm:py-5",
        ].join(" ")}
        style={{
          backgroundImage:
            'linear-gradient(rgba(0,0,0,0.60), rgba(0,0,0,0.60)), url("/heroBg.webp")',
          backgroundPosition: "center",
          backgroundSize: "cover",
        }}
      >

        <div className="relative z-[1] flex w-full max-w-[480px] flex-col items-center">
          <div className="mb-3 flex flex-col items-center gap-0 text-center">
            <img className="-mb-12 -mt-6 h-48 w-auto max-w-full shrink-0 object-contain sm:h-56" src="/logo (2).png" alt="Go Catering" />
            <div className="space-y-1.5">
              <p className="text-[19px] font-extrabold uppercase tracking-[0.14em] text-[#cf6e38] sm:text-[21px]">
                Go Catering
              </p>
              <p className="max-w-[360px] text-[15px] font-medium leading-6 text-white/90">
                {t("auth.login.controlCenter")}
              </p>
            </div>
          </div>
          {children}
        </div>
      </section>
    </main>
  );
}
