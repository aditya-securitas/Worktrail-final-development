import React, { useEffect, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  Ban,
  CheckCircle2,
  Folder,
  ListChecks,
  ListTodo,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import bgVideo from "./assets/video/the_element_related_to_BGV.mp4";
import { useAuth } from "./useAuth";
import axios from "axios";
import { API_ENDPOINTS, getAPI_HEADER } from "./endpoint";
import { ContributorBarChart } from "./Components/DashboardCharts";

const columnIconMap: { [key: string]: React.ElementType } = {
  ContributorCount: Folder,
  TotalRequest: ListChecks,
  CompletedRequest: CheckCircle2,
  PendingRequest: Ban,
  InProgressRequest: ListTodo,
};

const columnColorMap: {
  [key: string]: {
    colorClass: string;
    topBar: string;
    iconBg: string;
    glowBg: string;
  };
} = {
  ContributorCount: {
    colorClass: "text-indigo-700",
    topBar: "from-indigo-500 via-violet-500 to-sky-400",
    iconBg: "bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-indigo-500/25",
    glowBg: "bg-indigo-400/10",
  },
  TotalRequest: {
    colorClass: "text-blue-700",
    topBar: "from-sky-500 via-blue-500 to-cyan-400",
    iconBg: "bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-blue-500/25",
    glowBg: "bg-blue-400/10",
  },
  CompletedRequest: {
    colorClass: "text-emerald-700",
    topBar: "from-emerald-500 via-teal-500 to-cyan-400",
    iconBg: "bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-emerald-500/25",
    glowBg: "bg-emerald-400/10",
  },
  PendingRequest: {
    colorClass: "text-amber-700",
    topBar: "from-amber-500 via-orange-500 to-yellow-400",
    iconBg: "bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-amber-500/25",
    glowBg: "bg-amber-400/10",
  },
  InProgressRequest: {
    colorClass: "text-pink-700",
    topBar: "from-fuchsia-500 via-pink-500 to-rose-400",
    iconBg: "bg-gradient-to-br from-fuchsia-500 to-pink-600 text-white shadow-pink-500/25",
    glowBg: "bg-pink-400/10",
  },
};

const normalizeStatus = (status: unknown): string =>
  String(status ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

const isFoundDiscrepancyStatus = (status: unknown): boolean => {
  const normalized = normalizeStatus(status);
  return normalized === "found discrepency" || normalized === "found discrepancy";
};

const isDownloadedCompletedRow = (row: any): boolean => {
  const status = normalizeStatus(row?.Status ?? row?.status);
  const downloadStatus = String(
    row?.Downloadstatus ?? row?.DownloadStatus ?? row?.downloadstatus ?? ""
  ).trim();
  return status === "downloaded" && downloadStatus === "1";
};

export default function ContributorDashboard() {
  const { user, menu, token } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [dashboardCards, setDashboardCards] = useState<
    { columnName: string; value: string }[]
  >([]);

  useEffect(() => {
    const fetchDashboard = async () => {
      setLoading(true);
      try {
        const headers = {
          ...getAPI_HEADER(),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        };
        const [dashRes, clientDataRes] = await Promise.all([
          axios.post(
            API_ENDPOINTS.ContributorDash,
            {
              Contributor: user?.CompanyName || "",
            },
            { headers }
          ),
          axios
            .get(API_ENDPOINTS.AdminClientData, {
              params: { contributor: user?.CompanyName || "" },
              headers,
            })
            .catch(() => null),
        ]);

        const apiData = dashRes.data?.data || [];
        const clientRows = clientDataRes?.data?.data;
        const hasClientRows = Array.isArray(clientRows);
        const totalClientCount = hasClientRows ? clientRows.length : null;
        const completedDownloadedCount = hasClientRows
          ? clientRows.filter(isDownloadedCompletedRow).length
          : null;
        const foundDiscrepancyCount = hasClientRows
          ? clientRows.filter((row: any) =>
              isFoundDiscrepancyStatus(row?.Status ?? row?.status)
            ).length
          : null;

        setDashboardCards(
          apiData.map((item: any) => {
            const colLower = String(item.ColumnName || "").trim().toLowerCase();
            let value = item.Value;
            if (colLower === "totalrequest" && totalClientCount !== null) {
              value = String(totalClientCount);
            } else if (colLower === "completedrequest" && completedDownloadedCount !== null) {
              value = String(completedDownloadedCount);
            } else if (colLower === "pendingrequest" && foundDiscrepancyCount !== null) {
              value = String(foundDiscrepancyCount);
            }
            return {
              columnName: item.ColumnName,
              value,
            };
          })
        );
      } catch {
        setDashboardCards([]);
      } finally {
        setLoading(false);
      }
    };

    if (user?.CompanyName) {
      fetchDashboard();
    } else {
      setLoading(false);
    }
  }, [user?.CompanyName, token]);

  const handleCardClick = (columnName: string, index: number) => {
    const colLower = (columnName || "").toLowerCase();

    if (index === 0 || colLower.includes("contributor") || colLower.includes("employee")) {
      const addEmpRoute = menu?.find(
        (m) =>
          m.components?.toLowerCase().includes("addemployee") ||
          m.Route?.toLowerCase().includes("addemployee")
      )?.Route;

      if (addEmpRoute) {
        navigate(addEmpRoute);
      } else {
        const ut = (user?.Usertype || "").toLowerCase().trim().replace(/[\s_-]+/g, "");
        if (ut.includes("contributoruser")) {
          navigate("/ConUserAddEmployee");
        } else if (ut.includes("contributoradmin")) {
          navigate("/ConAdminAddEmployee");
        } else {
          navigate("/AddEmployee");
        }
      }
      return;
    }

    const srRoute =
      menu?.find(
        (m) =>
          m.components?.toLowerCase().includes("contributorservicerequest") ||
          m.components?.toLowerCase().includes("servicerequest") ||
          m.Route?.toLowerCase().includes("servicerequest")
      )?.Route || "/ServiceRequest";

    navigate(srRoute);
  };

  const getNumericCardValue = (pattern: RegExp) => {
    const match = dashboardCards.find((c) => pattern.test(c.columnName));
    if (!match) return 0;
    const parsed = parseInt(String(match.value || "0").replace(/[^0-9.-]+/g, ""), 10);
    return Number.isNaN(parsed) ? 0 : parsed;
  };

  const totalRequestsVal = getNumericCardValue(/total/i);
  const completedRequestsVal = getNumericCardValue(/complet/i);
  const completionPct =
    totalRequestsVal > 0 ? Math.round((completedRequestsVal / totalRequestsVal) * 100) : 0;

  return (
    <div className="mx-auto w-full max-w-[1600px] space-y-6 pb-8 select-text animate-fade-in">
      {/* 1. Executive Glossy Video Hero Section */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#021523] via-[#063249] to-[#0b616d] p-7 text-white shadow-[0_20px_50px_-15px_rgba(3,31,48,0.45)] ring-1 ring-inset ring-white/15 sm:p-8 min-h-[220px] flex flex-col justify-between">
        {/* Background Video */}
        <div className="absolute inset-0 w-full h-full z-0 overflow-hidden pointer-events-none opacity-40">
          <video
            className="object-fill absolute inset-0 w-full h-full object-cover mix-blend-overlay"
            autoPlay
            muted
            loop
            playsInline
          >
            <source src={bgVideo} type="video/mp4" />
          </video>
          <div className="absolute inset-0 bg-gradient-to-r from-[#021523]/95 via-[#031f30]/75 to-transparent z-10" />
        </div>

        {/* Specular Ambient Glows */}
        <div className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full bg-emerald-400/20 blur-3xl z-0" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/40 to-transparent z-10" />

        <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-end mt-auto">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.2em] text-emerald-100 bg-white/10 border border-white/20 px-3.5 py-1 rounded-full mb-3 backdrop-blur-md shadow-inner">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
              <Activity className="w-3.5 h-3.5 text-emerald-300" />
              Contributor Workspace
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight mb-2 text-white">
              Contributor Verification Portal
            </h2>
            <p className="text-slate-200/90 text-xs sm:text-sm leading-relaxed">
              Review inbound candidate background verification requests, verify employment credentials, and manage service requests.
            </p>
          </div>

          {/* Frosted Quick Telemetry Pill */}
          <div className="flex items-center gap-4 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-md self-start lg:self-end">
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-emerald-200/90">
                Total Requests
              </span>
              <span className="text-base font-extrabold tabular-nums text-white">
                {loading ? "—" : totalRequestsVal.toLocaleString("en-IN")}
              </span>
            </div>
            <div className="h-8 w-px bg-white/15" />
            <div>
              <span className="block text-[10px] font-bold uppercase tracking-wider text-cyan-200/90">
                Resolution Rate
              </span>
              <span className="text-base font-extrabold tabular-nums text-emerald-300">
                {loading ? "—" : `${completionPct}%`}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Glossy Dynamic Metric Cards Section */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {loading ? (
          Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="relative bg-white rounded-3xl shadow-sm border border-slate-200/80 overflow-hidden p-6 flex flex-col"
            >
              <div className="absolute top-0 left-0 right-0 h-1 bg-slate-200 animate-pulse" />
              <div className="flex justify-between items-start mb-3">
                <span className="h-4 bg-slate-100 rounded w-1/2 animate-pulse" />
                <span className="p-2.5 rounded-xl bg-slate-100 text-slate-200 animate-pulse">
                  <Folder className="w-4 h-4" />
                </span>
              </div>
              <div className="mt-5">
                <span className="font-extrabold block text-3xl text-slate-200 animate-pulse">
                  --
                </span>
                <span className="text-slate-300 font-medium mt-1.5 block text-[12px] h-3 animate-pulse" />
              </div>
            </div>
          ))
        ) : dashboardCards.length === 0 ? (
          <div className="col-span-full rounded-3xl border border-slate-200/80 bg-white text-center text-slate-500 py-10 text-sm font-medium shadow-sm">
            No dashboard data available.
          </div>
        ) : (
          dashboardCards.map((card, idx) => {
            const {
              colorClass = "text-sky-700",
              topBar = "from-sky-500 via-blue-500 to-cyan-400",
              iconBg = "bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-sky-500/25",
              glowBg = "bg-sky-400/10",
            } = columnColorMap[card.columnName] || {};
            const Icon = columnIconMap[card.columnName] || Folder;
            const title =
              card.columnName
                .replace(/([a-z])([A-Z])/g, "$1 $2")
                .replace(/^./, (str) => str.toUpperCase()) || card.columnName;

            return (
              <div
                key={card.columnName}
                onClick={() => handleCardClick(card.columnName, idx)}
                className="group relative overflow-hidden rounded-3xl border border-slate-200/80 bg-gradient-to-b from-white via-white to-slate-50/70 p-6 flex flex-col justify-between shadow-[0_10px_28px_-14px_rgba(15,23,42,0.12)] transition-all duration-200 hover:-translate-y-1 hover:border-slate-300/80 hover:shadow-[0_18px_36px_-14px_rgba(15,23,42,0.18)] cursor-pointer select-none"
              >
                <div className={`pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${topBar}`} />
                <div className={`pointer-events-none absolute -right-7 -top-7 h-24 w-24 rounded-full blur-2xl ${glowBg}`} />

                <div className="relative z-10 flex justify-between items-start gap-2 mb-3">
                  <span className="font-extrabold text-slate-500 tracking-wider uppercase text-[11px] leading-snug">
                    {title}
                  </span>
                  <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-md ring-1 ring-inset ring-white/30 ${iconBg}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                </div>

                <div className="relative z-10 mt-3 flex items-end justify-between gap-2">
                  <span className={`font-extrabold block tabular-nums tracking-tight text-3xl ${colorClass}`}>
                    {card.value}
                  </span>
                  <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-slate-400 opacity-0 transition-opacity group-hover:opacity-100">
                    Open
                    <ArrowUpRight className="h-3 w-3" />
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      <ContributorBarChart cards={dashboardCards} loading={loading} />
    </div>
  );
}
