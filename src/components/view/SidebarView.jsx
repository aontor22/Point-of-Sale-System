import React, { useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import Sidebar, { SidebarItem, SidebarSectionTitle } from "../ui/sidebar";
import { sidebarData } from "../../data/SidebarData";
import { filterSidebarSections, getStoredUser } from "@/utils/permissions";
import { useLanguage } from "@/context/LanguageContext";

const isCurrentPathInsideItem = (item, pathname) => {
  if (!item || !pathname) return false;

  if (item.path && (pathname === item.path || pathname.startsWith(`${item.path}/`))) {
    return true;
  }

  if (!Array.isArray(item.subItems)) return false;

  return item.subItems.some((sub) => {
    const subPath = typeof sub === "object" ? sub.path : undefined;
    return subPath && (pathname === subPath || pathname.startsWith(`${subPath}/`));
  });
};

const SidebarView = ({ collapsed = false, onToggle, mobileOpen = false, onCloseMobile }) => {
  const location = useLocation();
  const { t } = useLanguage();
  const [openMap, setOpenMap] = useState({});
  const toggle = (key) => setOpenMap((m) => ({ ...m, [key]: !m[key] }));

  const currentUser = getStoredUser();
  const visibleSidebarData = useMemo(
    () => filterSidebarSections(sidebarData, currentUser),
    [currentUser?.id, currentUser?.roleId, currentUser?.roleType, location.pathname]
  );

  return (
    <main className="App">
      <Sidebar collapsed={collapsed} onToggle={onToggle} mobileOpen={mobileOpen} onCloseMobile={onCloseMobile}>
        {visibleSidebarData.map((section) => (
          <React.Fragment key={section.title}>
            <SidebarSectionTitle>{t(section.title)}</SidebarSectionTitle>

            {section.items.map((item) => {
              const Icon = item.icon;
              const hasChildren =
                Array.isArray(item.subItems) && item.subItems.length > 0;
              const key = `${section.title}:${item.name}`;
              const autoOpen = isCurrentPathInsideItem(item, location.pathname);
              const isOpen = openMap[key] ?? autoOpen;

              if (!hasChildren) {
                return (
                  <SidebarItem
                    key={key}
                    icon={Icon ? <Icon /> : null}
                    text={t(item.name)}
                    active={isCurrentPathInsideItem(item, location.pathname)}
                    alert={item.alert}
                    to={item.path}
                    onClick={onCloseMobile}
                  />
                );
              }

              return (
                <React.Fragment key={key}>
                  <SidebarItem
                    icon={Icon ? <Icon /> : null}
                    text={t(item.name)}
                    active={isCurrentPathInsideItem(item, location.pathname)}
                    isParent
                    open={isOpen}
                    onClick={() => toggle(key)}
                  />
                  <ul
                    className={`pl-2 ${isOpen ? "max-h-96" : "max-h-0"} overflow-hidden transition-[max-height] duration-300 ease-in-out`}
                  >
                    {item.subItems.map((sub) => {
                      const subKey = typeof sub === "string" ? sub : sub.name;
                      const subText = typeof sub === "string" ? sub : sub.name;
                      const translatedSubText = t(subText);
                      const subPath = typeof sub === "object" ? sub.path : undefined;
                      const subActive = Boolean(
                        subPath &&
                        (location.pathname === subPath || location.pathname.startsWith(`${subPath}/`))
                      );

                      return (
                        <SidebarItem
                          key={subKey}
                          text={translatedSubText}
                          active={subActive}
                          className="pl-9 text-sm"
                          to={subPath}
                          onClick={onCloseMobile}
                        />
                      );
                    })}
                  </ul>
                </React.Fragment>
              );
            })}

            <hr className="my-3" />
          </React.Fragment>
        ))}
      </Sidebar>
    </main>
  );
};

export default SidebarView;
