import React, { useEffect } from "react";
import CustomCursor from "../common/CustomCursor";
import Header from "../header/Header";
import Home from "../home/Home";
import About from "../about/About";
import Skills from "../skills/Skills";
import Projects from "../projects/Projects";
import Qualification from "../qualification/Qualification";
import Contact from "../contact/Contact";
import Footer from "../footer/Footer";
import { PROFILE } from "../../data/portfolio";
import WebglNotice from "./WebglNotice";

/** The original single-page portfolio, unchanged apart from the 3D entry points. */
const ClassicPortfolio = () => {
  useEffect(() => {
    document.title = `${PROFILE.name} | ${PROFILE.title}`;
    // Sections mount after the hash changes, so jump to the requested section manually.
    const id = window.location.hash.slice(1);
    const target = id && id !== "home" ? document.getElementById(id) : null;
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
  }, []);

  return (
    <>
      <CustomCursor />
      <Header />
      <WebglNotice />
      <main className="pb-14 md:pb-0">
        <Home />
        <About />
        <Skills />
        <Projects />
        <Qualification />
        <Contact />
      </main>
      <Footer />
    </>
  );
};

export default ClassicPortfolio;
