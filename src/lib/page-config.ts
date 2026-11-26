export const pageConfig: Record<
  string,
  {
    title: string;
    description: string;
  }
> = {
  "/": {
    title: "Dashboard Overview",
    description:
      "Welcome back! Here's what's happening on the marketplace today.",
  },
  "/add-application": {
    title: "Add Application",
    description: "Complete the bookkeeper application and skills assessment",
  },
  "/applications": {
    title: "Applications",
    description: "Review applicant assessments and manage vetting decisions",
  },
  "/bookkeepers": {
    title: "Bookkeepers",
    description: "Vet bookkeeper applications before they join the marketplace",
  },
  "/business-owners": {
    title: "Business Owners",
    description: "Approve business owners before they can request bookkeepers",
  },
  "/users-management": {
    title: "Users Management",
    description: "Manage user accounts and permissions",
  },
};

export const getPageConfig = (pathname: string) => {
  if (pathname.startsWith("/applications/")) {
    return {
      title: "Skill Assessment",
      description: "Review the application assessment section by section",
    };
  }
  if (pathname.startsWith("/edit-application/")) {
    return {
      title: "Edit Application",
      description: "Update candidate information and assessment answers",
    };
  }
  return (
    pageConfig[pathname] || {
      title: "Dashboard",
      description: "Welcome back",
    }
  );
};
