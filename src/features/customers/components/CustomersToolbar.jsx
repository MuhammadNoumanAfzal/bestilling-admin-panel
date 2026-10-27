import { ct, useCustomerLanguage } from "../customerTranslation.js";
import { useState, useEffect, useRef } from "react";
import { ChevronDown, MapPin, Search } from "lucide-react";

export default function CustomersToolbar({
  searchTerm,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  cityFilter,
  onCityFilterChange,
  statuses = [],
  cities = [],
  onResetFilters,
}) {
  useCustomerLanguage();
  const [activeDropdown, setActiveDropdown] = useState(null);
  const toolbarRef = useRef(null);

  // Close dropdowns when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (toolbarRef.current && !toolbarRef.current.contains(event.target)) {
        setActiveDropdown(null);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleSelectStatus = (val) => {
    onStatusFilterChange(val);
    setActiveDropdown(null);
  };

  const handleSelectCity = (val) => {
    onCityFilterChange(val);
    setActiveDropdown(null);
  };

  const statusOptions = statuses.map((status) => ({
    label: status,
    value: status,
  }));

  return (
    <div ref={toolbarRef} className="flex flex-col gap-4 border-b border-[#e7ddd5] bg-[#fcfbfa] p-4 select-none">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1 min-w-0 max-w-sm">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={ct("Search by ID, customer name or phone...")}
            className="h-9 w-full rounded-[8px] border border-[#ddd4cb] bg-white pl-9 pr-4 text-[13px] text-[#231913] outline-none transition placeholder:text-[#baaea0] focus:border-[#cf6e38] focus:shadow-[0_0_0_3px_rgba(207,110,56,0.12)]"
          />
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#baaea0]">
            <Search size={13} />
          </span>
        </div>

        <button
          onClick={onResetFilters}
          className="inline-flex h-9 items-center justify-center rounded-[8px] border border-[#d8ccc2] bg-white px-4 text-[12px] font-bold text-[#4d423b] transition hover:bg-[#faf9f8] cursor-pointer outline-none self-end md:self-auto"
          type="button"
        >{ct("Clear Filters")}{" "}</button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative">
          <button
            onClick={() => setActiveDropdown(activeDropdown === "status" ? null : "status")}
            className={`inline-flex h-9 items-center justify-between gap-1.5 rounded-[8px] border px-3 text-[12px] font-semibold outline-none transition hover:bg-[#faf9f8] cursor-pointer ${
              statusFilter
                ? "border-[#cf6e38] bg-[#fffcfb] text-[#cf6e38]"
                : "border-[#d8ccc2] bg-white text-[#4d423b]"
            }`}
            type="button"
          >
            <span>{statusFilter ? ct("Status: {{value0}}", { value0: ct(statusFilter) }) : ct("Customer Status")}</span>
            <ChevronDown size={13} className="text-[#8c8077]" />
          </button>

          {activeDropdown === "status" && (
            <div className="absolute left-0 mt-1 z-30 w-36 rounded-[8px] border border-[#d8ccc2] bg-white py-1 shadow-[0_6px_16px_rgba(53,34,20,0.1)] text-left">
              {statusOptions.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => handleSelectStatus(opt.value)}
                  className={`block w-full px-3.5 py-1.5 text-left text-[12px] font-semibold transition cursor-pointer ${
                    statusFilter === opt.value
                      ? "bg-[#fff3ec] text-[#d96834] font-bold"
                      : "text-[#6f655e] hover:bg-[#faf5f1] hover:text-[#cf6e38]"
                  }`}
                  type="button"
                >
                  {ct(opt.label)}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="relative min-w-[220px] flex-1 sm:max-w-[280px] sm:flex-none">
          <input
            className="h-9 w-full rounded-[8px] border border-[#d8ccc2] bg-white pl-9 pr-4 text-[12px] font-semibold text-[#4d423b] outline-none transition placeholder:text-[#8c8077] focus:border-[#cf6e38] focus:shadow-[0_0_0_3px_rgba(207,110,56,0.12)]"
            list="customer-city-filter-options"
            onChange={(event) => handleSelectCity(event.target.value)}
            placeholder={ct("Search city...")}
            type="text"
            value={cityFilter}
          />
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8c8077]">
            <MapPin size={13} />
          </span>
          <datalist id="customer-city-filter-options">
            {cities.map((city) => (
              <option key={city} value={city} />
            ))}
          </datalist>
        </div>
      </div>
    </div>
  );
}
